import Foundation

struct StoredComposerDraft: Codable {
    let mealId: UUID
    let sentTextId: UUID?
    let text: String
    let photos: [Photo]

    struct Photo: Codable {
        let id: UUID
        let takenAt: PhotoExif.WallClock?
        let takenAtUtcOffsetSeconds: Int?
        let entry: String?
        let addedAt: Date?
    }

    init(_ draft: ComposerDraft) {
        mealId = draft.mealId
        sentTextId = draft.sentTextId
        text = draft.text.text
        photos = draft.photos.map(Photo.init)
    }

    var draft: ComposerDraft {
        ComposerDraft(
            mealId: mealId, sentTextId: sentTextId ?? mealId, text: TextDraft(text: text),
            photos: photos.map(\.photo))
    }
}

extension StoredComposerDraft.Photo {
    init(_ photo: ComposerDraft.Photo) {
        id = photo.id
        entry = photo.entry.rawValue
        addedAt = photo.addedAt
        switch photo.exif {
        case .none:
            takenAt = nil
            takenAtUtcOffsetSeconds = nil
        case .takenAt(let wallClock, let utcOffsetSeconds):
            takenAt = wallClock
            takenAtUtcOffsetSeconds = utcOffsetSeconds
        }
    }

    var photo: ComposerDraft.Photo {
        ComposerDraft.Photo(
            id: id, exif: exif,
            entry: entry.flatMap(MealDraft.Entry.init(rawValue:)) ?? .captured,
            addedAt: addedAt ?? .now)
    }

    private var exif: PhotoExif {
        guard let takenAt else { return .none }
        return .takenAt(takenAt, utcOffsetSeconds: takenAtUtcOffsetSeconds)
    }
}
