public import Foundation

extension MealPhotos {
    // 並びに無い写真は消す。写真の無い下書きは、置き場ごと消す
    public func keepDraft(_ draft: ComposerDraft, adding originals: [UUID: Data]) throws {
        guard draft.isMeal else {
            if Self.exists(folders.drafts) {
                try FileManager.default.removeItem(at: folders.drafts)
            }
            return
        }
        for (photoId, original) in originals {
            try write(original, to: draftPhotoPath(id: photoId))
        }
        try write(JSONEncoder().encode(StoredComposerDraft(draft)), to: draftFile)
        let kept = Set(draft.photos.map(\.id.uuidString) + [draftFile.lastPathComponent])
        let files = try FileManager.default.contentsOfDirectory(
            at: folders.drafts, includingPropertiesForKeys: nil)
        for file in files where !kept.contains(file.lastPathComponent) {
            try FileManager.default.removeItem(at: file)
        }
    }

    public func draft() -> ComposerDraft? {
        guard let json = try? Data(contentsOf: draftFile),
            var draft = try? JSONDecoder().decode(StoredComposerDraft.self, from: json).draft
        else { return nil }
        for photo in draft.photos where draftPhotoFile(id: photo.id) == nil {
            draft.removePhoto(id: photo.id)
        }
        return draft.isMeal ? draft : nil
    }

    public func draftPhotoFile(id photoId: UUID) -> URL? {
        let file = draftPhotoPath(id: photoId)
        return Self.exists(file) ? file : nil
    }

    func draftOriginals(of draft: ComposerDraft) throws -> [UUID: Data] {
        try Dictionary(
            uniqueKeysWithValues: draft.photos.map {
                ($0.id, try Data(contentsOf: draftPhotoPath(id: $0.id)))
            })
    }

    private var draftFile: URL {
        folders.drafts.appending(path: "draft.json")
    }

    private func draftPhotoPath(id photoId: UUID) -> URL {
        folders.drafts.appending(path: photoId.uuidString)
    }
}
