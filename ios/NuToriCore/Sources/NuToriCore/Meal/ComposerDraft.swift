public import Foundation

public struct ComposerDraft: Equatable, Sendable {
    // 送ると、そのまま食事の ID になる。書けたかが分からないまま同じ下書きを送り直しても、1食にするため
    public let mealId: UUID
    public var text: TextDraft
    public private(set) var usualDishes: [AttachedUsualDish] = []
    public private(set) var photos: [Photo]

    public struct AttachedUsualDish: Identifiable, Hashable, Sendable {
        public let candidate: UsualDishCandidate
        public let filtered: Bool

        public var id: UUID { candidate.dish.id }
    }

    public struct Photo: Identifiable, Hashable, Sendable {
        public let id: UUID
        public let exif: PhotoExif

        public init(id: UUID, exif: PhotoExif) {
            self.id = id
            self.exif = exif
        }
    }

    public init(mealId: UUID, text: TextDraft, photos: [Photo]) {
        self.mealId = mealId
        self.text = text
        self.photos = photos
    }

    public static func empty() -> ComposerDraft {
        ComposerDraft(mealId: UUID(), text: .empty, photos: [])
    }

    public var hasPhotos: Bool { !photos.isEmpty }

    public var isBlank: Bool { !recordsMeal && text.text.isEmpty }

    public var canSend: Bool {
        recordsMeal ? !text.isOverLimit : text.canSend
    }

    public var showsPresets: Bool { !hasPhotos && text.showsPresets }

    public var lengthNotice: TextDraft.LengthNotice? { text.lengthNotice }

    public var canAddPhoto: Bool { photos.count < MealDraft.maxPhotosPerMeal }

    public var caption: String? { SentText.acceptedBody(typed: text.text) }

    public var canAttachUsualDish: Bool { UsualDishSelection.canAdd(to: usualDishes.count) }

    public func isAttached(_ candidate: UsualDishCandidate) -> Bool {
        usualDishes.contains { $0.candidate.isSameUsualDish(as: candidate) }
    }

    public mutating func updateUsualDishes(to candidates: [UsualDishCandidate]) {
        usualDishes = usualDishes.compactMap { attached in
            let current =
                candidates.first { $0.dish.id == attached.id }
                ?? candidates.first { $0.isSameUsualDish(as: attached.candidate) }
            return current.map { AttachedUsualDish(candidate: $0, filtered: attached.filtered) }
        }
    }

    public mutating func attach(_ candidate: UsualDishCandidate) {
        guard canAttachUsualDish, !isAttached(candidate) else { return }
        usualDishes.append(
            AttachedUsualDish(
                candidate: candidate, filtered: UsualDishFilter.word(in: text.text) != nil))
        text = .empty
    }

    public mutating func removeUsualDish(id: UUID) {
        usualDishes.removeAll { $0.id == id }
    }

    public mutating func add(_ photo: Photo) {
        photos.append(photo)
    }

    public mutating func removePhoto(id: UUID) {
        photos.removeAll { $0.id == id }
    }

    var recordsMeal: Bool { !usualDishes.isEmpty || hasPhotos }

    var usualDishSelection: UsualDishSelection? {
        guard !usualDishes.isEmpty else { return nil }
        return UsualDishSelection(
            candidates: usualDishes.map(\.candidate),
            filtered: usualDishes.contains(where: \.filtered))
    }

    mutating func removeAllUsualDishes() {
        usualDishes = []
    }

    func left(afterSending sent: ComposerDraft) -> ComposerDraft {
        ComposerDraft(
            mealId: UUID(), text: text.left(afterSending: sent.text),
            photos: photos.filter { !sent.photos.contains($0) })
    }
}
