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
                mealId: UUID(), sentTextId: UUID(), text: TextDraft(text: "ご飯は半分残した"),
                photos: [
                    .takenAtLunch(),
                    .withoutTakenTime(),
                ])
            try await photos.keepDraft(
                draft,
                adding: [draft.photos[0].id: Data([0x01]), draft.photos[1].id: Data([0x02])])
        }

        @Test("アプリを開き直しても、食事と文の ID・文・写真の並びと撮った時刻と入口を読めること")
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

    @Suite("入口と文の ID を持たない前の版の下書きが、置き場に残っているとき")
    struct DraftFromEarlierVersion {
        @Test("撮った写真として読み、何度読んでも同じ文の ID にすること")
        func readsAsCaptured() async throws {
            let folders = MealPhotos.Folders.temporary()
            let photos = MealPhotos.fixture(folders: folders)
            let photo = ComposerDraft.Photo.takenAtLunch()
            let mealId = UUID()
            try FileManager.default.createDirectory(
                at: folders.drafts, withIntermediateDirectories: true)
            try Data([0x01]).write(to: folders.drafts.appending(path: photo.id.uuidString))
            try Data(
                """
                {"mealId":"\(mealId.uuidString)","text":"ご飯は半分残した","photos":[
                  {"id":"\(photo.id.uuidString)","takenAtUtcOffsetSeconds":32400,
                   "takenAt":{"year":2026,"month":9,"day":22,"hour":12,"minute":10,"second":0}}]}
                """.utf8
            ).write(to: folders.drafts.appending(path: "draft.json"))

            let draft = try #require(await photos.draft())

            #expect(draft.mealId == mealId)
            #expect(draft.text.text == "ご飯は半分残した")
            #expect(draft.photos.map(\.id) == [photo.id])
            #expect(draft.photos.map(\.exif) == [photo.exif])
            #expect(draft.photos.map(\.entry) == [.captured])
            #expect(await photos.draft()?.sentTextId == draft.sentTextId)
        }
    }
}
