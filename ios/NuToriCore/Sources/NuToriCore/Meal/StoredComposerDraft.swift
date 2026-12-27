import Foundation

struct StoredComposerDraft: Codable {
    let mealId: UUID
    let text: String
    let photos: [Photo]

    struct Photo: Codable {
        let id: UUID
        let takenAt: PhotoExif.WallClock?
        let takenAtUtcOffsetSeconds: Int?
    }

    init(_ draft: ComposerDraft) {
        mealId = draft.mealId
        text = draft.text.text
        photos = draft.photos.map(Photo.init)
    }

    var draft: ComposerDraft {
        ComposerDraft(
            mealId: mealId, text: TextDraft(text: text),
            photos: photos.map { ComposerDraft.Photo(id: $0.id, exif: $0.exif) })
    }
}

extension StoredComposerDraft.Photo {
    init(_ photo: ComposerDraft.Photo) {
        id = photo.id
        switch photo.exif {
        case .none:
            takenAt = nil
            takenAtUtcOffsetSeconds = nil
        case .takenAt(let wallClock, let utcOffsetSeconds):
            takenAt = wallClock
            takenAtUtcOffsetSeconds = utcOffsetSeconds
        }
    }

    var exif: PhotoExif {
        guard let takenAt else { return .none }
        return .takenAt(takenAt, utcOffsetSeconds: takenAtUtcOffsetSeconds)
    }
}
