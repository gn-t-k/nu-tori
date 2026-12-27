public import Foundation

public struct ComposerDraft: Equatable, Sendable {
    // 送ると、そのまま1食目と文の ID になる。書けたかが分からないまま同じ下書きを送り直しても、増やさないため
    public let mealId: UUID
    public let sentTextId: UUID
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
        public let entry: MealDraft.Entry

        public init(id: UUID, exif: PhotoExif, entry: MealDraft.Entry) {
            self.id = id
            self.exif = exif
            self.entry = entry
        }
    }

    public init(mealId: UUID, sentTextId: UUID, text: TextDraft, photos: [Photo]) {
        self.mealId = mealId
        self.sentTextId = sentTextId
        self.text = text
        self.photos = photos
    }

    public static func empty() -> ComposerDraft {
        ComposerDraft(mealId: UUID(), sentTextId: UUID(), text: .empty, photos: [])
    }

    public static let maxPhotos = 10

    public var hasPhotos: Bool { !photos.isEmpty }

    public var isBlank: Bool { !recordsMeal && text.text.isEmpty }

    public var canSend: Bool {
        recordsMeal ? !text.isOverLimit : text.canSend
    }

    public var lengthNotice: TextDraft.LengthNotice? { text.lengthNotice }

    public var canAddPhoto: Bool { photos.count < Self.maxPhotos }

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

    func sentText(sentAt: Date, in timeZone: TimeZone) -> SentText? {
        caption.map { SentText(id: sentTextId, body: $0, sentAt: sentAt, timeZone: timeZone) }
    }

    func meals(sentAt: Date, in timeZone: TimeZone) -> [Meal] {
        let sentTextId = sentText(sentAt: sentAt, in: timeZone)?.id
        return MealDraft.meals(from: photos, sentAt: sentAt, deviceTimeZone: timeZone)
            .enumerated().map { index, meal in
                Meal(
                    id: index == 0 ? mealId : meal.photoIds[0], draft: meal,
                    sentTextId: sentTextId)
            }
    }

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
            mealId: UUID(), sentTextId: UUID(), text: text.left(afterSending: sent.text),
            photos: photos.filter { !sent.photos.contains($0) })
    }
}
