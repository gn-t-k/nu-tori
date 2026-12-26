import Foundation
import NuToriCore
import Testing

extension MealPhotosTests {
    @Suite("入力欄の下書きを置いたとき")
    struct KeepingComposerDraft {
        let folders: MealPhotos.Folders
        let photos: MealPhotos
        let draft: ComposerDraft

        init() async throws {
            folders = .temporary()
            photos = .fixture(folders: folders)
            draft = ComposerDraft(
                mealId: UUID(), text: TextDraft(text: "ご飯は半分残した"),
                photos: [.takenAtLunch(), ComposerDraft.Photo(id: UUID(), exif: .none)])
            try await photos.keepDraft(
                draft,
                adding: [draft.photos[0].id: Data([0x01]), draft.photos[1].id: Data([0x02])])
        }

        @Test("アプリを開き直しても、食事の ID・文・写真の並びと撮った時刻を読めること")
        func readsAfterRelaunch() async throws {
            let relaunched = MealPhotos.fixture(folders: folders)

            #expect(await relaunched.draft() == draft)
            let file = try #require(await relaunched.draftPhotoFile(id: draft.photos[1].id))
            #expect(try Data(contentsOf: file) == Data([0x02]))
        }

        @Test("外した写真のファイルを消し、残りの写真は残すこと")
        func removesDroppedPhoto() async throws {
            var left = draft
            left.removePhoto(id: draft.photos[0].id)

            try await photos.keepDraft(left, adding: [:])

            #expect(await photos.draftPhotoFile(id: draft.photos[0].id) == nil)
            #expect(await photos.draftPhotoFile(id: draft.photos[1].id) != nil)
            #expect(await photos.draft() == left)
        }

        @Test("写真の無い下書きを置くと、置き場ごと消すこと")
        func removesEverything() async throws {
            try await photos.keepDraft(.empty(), adding: [:])

            #expect(await photos.draft() == nil)
            #expect(!FileManager.default.fileExists(atPath: folders.drafts.path()))
        }

        @Test("写真のファイルが欠けていたら、その写真だけを除いて読むこと")
        func skipsMissingPhoto() async throws {
            let missing = try #require(await photos.draftPhotoFile(id: draft.photos[0].id))
            try FileManager.default.removeItem(at: missing)

            #expect(await photos.draft()?.photos == [draft.photos[1]])
        }
    }
}
