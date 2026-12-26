public import Foundation

public struct ComposerDraft: Equatable, Sendable {
    // 送ると、そのまま食事の ID になる。書けたかが分からないまま同じ下書きを送り直しても、1食にするため
    public let mealId: UUID
    public var text: TextDraft
    public private(set) var photos: [Photo]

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

    public var isMeal: Bool { !photos.isEmpty }

    public var isBlank: Bool { photos.isEmpty && text.text.isEmpty }

    public var canSend: Bool {
        isMeal ? !text.isOverLimit : text.canSend
    }

    public var showsPresets: Bool { !isMeal && text.showsPresets }

    public var lengthNotice: TextDraft.LengthNotice? { text.lengthNotice }

    public var canAddPhoto: Bool { photos.count < MealDraft.maxPhotosPerMeal }

    public var caption: String? { SentText.acceptedBody(typed: text.text) }

    public mutating func add(_ photo: Photo) {
        photos.append(photo)
    }

    public mutating func removePhoto(id: UUID) {
        photos.removeAll { $0.id == id }
    }

    // 送っているあいだに書いた文と撮った写真は、次の下書きに残す
    func left(afterSending sent: ComposerDraft) -> ComposerDraft {
        ComposerDraft(
            mealId: UUID(), text: text == sent.text ? .empty : text,
            photos: photos.filter { !sent.photos.contains($0) })
    }
}
