public import Foundation

public struct ComposerDraft: Equatable, Sendable {
    public let mealId: UUID
    public let sentTextId: UUID
    public var text: TextDraft
    public private(set) var dishes: [AttachedDish] = []
    public private(set) var photos: [Photo]

    public enum AttachedDish: Identifiable, Hashable, Sendable {
        case usualDish(UsualDishCandidate, filtered: Bool)
        case repeated(DishContents)

        public var contents: DishContents {
            switch self {
            case .usualDish(let candidate, _): candidate.contents
            case .repeated(let contents): contents
            }
        }

        public var id: UUID { contents.dish.id }
    }

    public struct Photo: Identifiable, Hashable, Sendable {
        public let id: UUID
        public let exif: PhotoExif
        public let entry: MealDraft.Entry
        public let addedAt: Date

        public init(id: UUID, exif: PhotoExif, entry: MealDraft.Entry, addedAt: Date) {
            self.id = id
            self.exif = exif
            self.entry = entry
            self.addedAt = addedAt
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

    public var caption: String? { SentText.acceptedBody(typed: text.text) }

    public var canAttachUsualDish: Bool { UsualDishSelection.canAdd(1, to: dishes.count) }

    public func isAttached(_ candidate: UsualDishCandidate) -> Bool {
        dishes.contains { $0.contents.dish.name == candidate.dish.name }
    }

    public mutating func updateUsualDishes(to candidates: [UsualDishCandidate]) {
        let repeatedDishIds = Set(dishes.filter(\.isRepeated).map(\.id))
        dishes = dishes.compactMap { attached in
            guard case .usualDish(let candidate, let filtered) = attached else { return attached }
            let current =
                candidates.first { $0.dish.id == attached.id }
                ?? candidates.first { $0.dish.name == candidate.dish.name }
            guard let current, !repeatedDishIds.contains(current.dish.id) else { return nil }
            return .usualDish(current, filtered: filtered)
        }
    }

    public mutating func updateRepeatedDishes(among cards: [MealCard]) {
        guard dishes.contains(where: \.isRepeated) else { return }
        let copyable = DishContents.copyable(among: cards)
        dishes = dishes.compactMap { attached in
            attached.isRepeated ? copyable[attached.id].map { .repeated($0) } : attached
        }
    }

    public mutating func attach(_ candidate: UsualDishCandidate) {
        guard canAttachUsualDish, !isAttached(candidate) else { return }
        dishes.append(
            .usualDish(candidate, filtered: UsualDishFilter.word(in: text.text) != nil))
        text = .empty
    }

    public mutating func attach(_ mealRepeat: MealRepeat) {
        let added = mealRepeat.dishes.filter { dish in !dishes.contains { $0.id == dish.dish.id } }
        guard UsualDishSelection.canAdd(added.count, to: dishes.count) else { return }
        dishes += added.map { .repeated($0) }
    }

    public mutating func removeDish(id: UUID) {
        dishes.removeAll { $0.id == id }
    }

    public mutating func add(_ photo: Photo) {
        photos.append(photo)
    }

    public mutating func removePhoto(id: UUID) {
        photos.removeAll { $0.id == id }
    }

    var recordsMeal: Bool { !dishes.isEmpty || hasPhotos }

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
        guard !dishes.isEmpty else { return nil }
        var candidates: [UsualDishCandidate] = []
        var hasFiltered = false
        var repeated: [DishContents] = []
        for dish in dishes {
            switch dish {
            case .usualDish(let candidate, let filtered):
                candidates.append(candidate)
                hasFiltered = hasFiltered || filtered
            case .repeated(let contents):
                repeated.append(contents)
            }
        }
        return UsualDishSelection(
            candidates: candidates, filtered: hasFiltered, repeated: repeated)
    }

    mutating func removeAllDishes() {
        dishes = []
    }

    func left(afterSending sent: ComposerDraft) -> ComposerDraft {
        ComposerDraft(
            mealId: UUID(), sentTextId: UUID(), text: text.left(afterSending: sent.text),
            photos: photos.filter { !sent.photos.contains($0) })
    }
}

extension ComposerDraft.AttachedDish {
    fileprivate var isRepeated: Bool {
        switch self {
        case .usualDish: false
        case .repeated: true
        }
    }
}
