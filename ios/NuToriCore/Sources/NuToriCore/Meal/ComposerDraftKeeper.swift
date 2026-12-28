public import Foundation
public import Observation

// 撮った写真は、確かめているあいだに落ちても残るよう、「写真を使用」を待たずに撮ってすぐ下書きの置き場に書く
@MainActor
@Observable
public final class ComposerDraftKeeper {
    public private(set) var draft = ComposerDraft.empty()
    public private(set) var capture = Capture.live
    public private(set) var isSending = false
    public private(set) var usedPhotoCount = 0
    public private(set) var loadingPhotoCount = 0

    public enum Capture: Equatable, Sendable {
        case live
        case taking
        case reviewing(ComposerDraft.Photo)
        case failed

        fileprivate var awaitsPhoto: Bool {
            switch self {
            case .taking, .reviewing: true
            case .live, .failed: false
            }
        }
    }

    public init(
        photos: MealPhotos, isRecorded: @escaping @Sendable (_ mealId: UUID) async -> Bool,
        errorReporting: any ErrorReportingSession, now: @escaping @Sendable () -> Date
    ) {
        self.photos = photos
        self.isRecorded = isRecorded
        self.errorReporting = errorReporting
        self.now = now
    }

    public func restore() async {
        _ = await saving?.value
        let kept = await photos.draft()
        if let kept, await isRecorded(kept.mealId) {
            draft = .empty()
            save()
        } else {
            draft = kept ?? .empty()
        }
        capture = .live
    }

    public func edit(_ change: (inout TextDraft) -> Void) {
        change(&draft.text)
        if draftToKeep.hasPhotos {
            save()
        }
    }

    public func attach(
        _ candidate: UsualDishCandidate,
        animating animate: @escaping @MainActor (_ change: () -> Void) -> Void
    ) async {
        guard !isSending else { return }
        var attached = draft
        attached.attach(candidate)
        await clear(leaving: attached, animating: animate)
    }

    public func usualDishesChanged(to candidates: [UsualDishCandidate]) {
        draft.updateUsualDishes(to: candidates)
    }

    public func attach(_ mealRepeat: MealRepeat) {
        guard !isSending else { return }
        draft.attach(mealRepeat)
    }

    public func mealsChanged(to cards: [MealCard]) {
        draft.updateRepeatedDishes(among: cards)
    }

    public func removeDish(id: UUID) {
        guard !isSending else { return }
        draft.removeDish(id: id)
    }

    public func removePhoto(id: UUID) {
        guard !isSending else { return }
        draft.removePhoto(id: id)
        save()
    }

    public var remainingPhotoCount: Int {
        let awaited = loadingPhotoCount + (capture.awaitsPhoto ? 1 : 0)
        return max(0, ComposerDraft.maxPhotos - draft.photos.count - awaited)
    }

    public var canAddPhoto: Bool { remainingPhotoCount > 0 }

    public var awaitsPhoto: Bool { loadingPhotoCount > 0 || capture.awaitsPhoto }

    public var canSend: Bool { draft.canSend && loadingPhotoCount == 0 && !isSending }

    public var dishesAwaitingSend: [DishContents] {
        isSending ? [] : draft.dishes.map(\.contents)
    }

    public var canTakePhoto: Bool { canAddPhoto && !capture.awaitsPhoto && !isSending }

    public func pickPhotos(
        count: Int, load: @escaping @MainActor () async -> [MealPhotoOriginal]
    ) -> Task<Bool, Never> {
        guard !isSending else { return Task { false } }
        loadingPhotoCount += count
        let addedAt = now()
        let earlierPicking = picking
        let next = Task {
            let picked = await load().map { original in
                (
                    photo: ComposerDraft.Photo(
                        id: UUID(), exif: original.exif, entry: .picked, addedAt: addedAt),
                    data: original.data
                )
            }
            _ = await earlierPicking?.value
            guard !picked.isEmpty else {
                loadingPhotoCount -= count
                return false
            }
            let photos = picked.map(\.photo)
            arrived += photos
            let kept = await save(
                adding: Dictionary(uniqueKeysWithValues: picked.map { ($0.photo.id, $0.data) })
            ).value
            arrived.removeAll { photos.contains($0) }
            loadingPhotoCount -= count
            guard kept else { return false }
            for photo in photos {
                draft.add(photo)
            }
            return true
        }
        picking = next
        return next
    }

    public func takePhoto(_ take: @escaping @MainActor () async throws -> MealPhotoOriginal) {
        guard canTakePhoto else { return }
        capture = .taking
        usesOnArrival = false
        taking = Task {
            do {
                let original = try await take()
                let photo = ComposerDraft.Photo(
                    id: UUID(), exif: original.exif, entry: .captured, addedAt: now())
                arrived.append(photo)
                let kept = await save(adding: [photo.id: original.data]).value
                arrived.removeAll { $0 == photo }
                guard kept else {
                    capture = .failed
                    return
                }
                if usesOnArrival {
                    use(photo)
                } else {
                    capture = .reviewing(photo)
                }
            } catch {
                await errorReporting.report(error, as: .mealPhotoCapture)
                capture = usesOnArrival ? .live : .failed
            }
        }
    }

    public func retake() {
        guard case .reviewing = capture else { return }
        capture = .live
        save()
    }

    public func useReviewed() {
        guard case .reviewing(let photo) = capture else { return }
        use(photo)
    }

    public func cameraClosed() {
        switch capture {
        case .live: break
        case .taking: usesOnArrival = true
        case .reviewing(let photo): use(photo)
        case .failed: capture = .live
        }
    }

    // 返す仕事が終わるまで、裏で動く時間をもらう
    public func noteAppBackgrounded() -> Task<Void, Never> {
        cameraClosed()
        return Task {
            await taking?.value
            _ = await picking?.value
            _ = await saving?.value
        }
    }

    public func photoFile(id: UUID) async -> URL? {
        await photos.draftPhotoFile(id: id)
    }

    public func send(
        at sentAt: Date,
        animating animate: @escaping @MainActor (_ change: () -> Void) -> Void,
        perform: (UserEdit) async -> UserEdit.Outcome
    ) async {
        guard canSend else { return }
        let sent = draft
        guard sent.recordsMeal else {
            await clear(leaving: .empty(), animating: animate)
            _ = await perform(.sendText(sent.text))
            return
        }
        isSending = true
        defer { isSending = false }
        _ = await saving?.value
        if let usualDishes = sent.usualDishSelection {
            guard
                case .written = await perform(
                    .recordUsualDishMeal(usualDishes, recordedAt: sentAt))
            else { return }
            animate { draft.removeAllDishes() }
        }
        if sent.hasPhotos {
            guard case .written = await perform(.recordPhotoMeals(sent, sentAt: sentAt)) else {
                return
            }
        } else if sent.text.canSend {
            guard case .written = await perform(.sendText(sent.text)) else { return }
        }
        await clear(leaving: draft.left(afterSending: sent), animating: animate)
        save()
    }

    // 一度に空にしない。日本語のキーボードでひらがなを確定した直後に空にすると、欄に文字が残る（SwiftUI の TextField の不具合、FB16817300）。
    // 空でない別の文に置き換えてから次の回で空にすると残らない。空白にするのは、「送る」が押せない文のため。
    // 知られた回避策の「最後の1文字を消してから空にする」は、1文字の文でその場で空になり、残る
    private func clear(
        leaving left: ComposerDraft, animating animate: @escaping @MainActor (() -> Void) -> Void
    ) async {
        guard !draft.text.text.isEmpty, left.text.text.isEmpty else {
            animate { draft = left }
            return
        }
        let blank = " "
        animate {
            draft = left
            draft.text = TextDraft(text: blank)
        }
        await Task {
            guard draft.text.text == blank else { return }
            animate { draft.text = .empty }
        }.value
    }

    private let photos: MealPhotos
    private let isRecorded: @Sendable (_ mealId: UUID) async -> Bool
    private let errorReporting: any ErrorReportingSession
    private let now: @Sendable () -> Date
    @ObservationIgnored private var usesOnArrival = false
    @ObservationIgnored private var arrived: [ComposerDraft.Photo] = []
    @ObservationIgnored private var taking: Task<Void, Never>?
    @ObservationIgnored private var picking: Task<Bool, Never>?
    @ObservationIgnored private var saving: Task<Bool, Never>?

    private var draftToKeep: ComposerDraft {
        var kept = draft
        for photo in arrived {
            kept.add(photo)
        }
        if case .reviewing(let photo) = capture {
            kept.add(photo)
        }
        return kept
    }

    private func use(_ photo: ComposerDraft.Photo) {
        capture = .live
        draft.add(photo)
        usedPhotoCount += 1
        save()
    }

    // 前の書き込みを待ってから書く。順が入れ替わると、新しい写真を並びに無いものとして消してしまう
    @discardableResult
    private func save(adding originals: [UUID: Data] = [:]) -> Task<Bool, Never> {
        let previous = saving
        let kept = draftToKeep
        let next = Task {
            _ = await previous?.value
            do {
                try await photos.keepDraft(kept, adding: originals)
                return true
            } catch {
                await errorReporting.report(error, as: .composerDraftSave)
                return false
            }
        }
        saving = next
        return next
    }
}
