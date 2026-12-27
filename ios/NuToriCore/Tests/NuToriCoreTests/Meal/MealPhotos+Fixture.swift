import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport

extension MealPhotos {
    static func fixture(
        folders: Folders = .temporary(),
        uploader: MealPhotoUploaderMock = .ok(),
        downscale: @escaping @Sendable (Data) throws -> Data = { Data("縮小版:".utf8) + $0 },
        transport: ClientTransportMock = .mealPhotos([:]),
        appBuildGate: AppBuildGate = .sample,
        errorReporting: ErrorReportingSessionMock = .ok()
    ) -> MealPhotos {
        MealPhotos(
            folders: folders,
            uploader: uploader,
            downscale: downscale,
            client: NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!,
                transport: transport,
                appBuildGate: appBuildGate,
                sessionToken: { "session-1" }
            ),
            errorReporting: errorReporting
        )
    }

    func capturingLunch(_ originals: [Data] = [Data([0x01])], typed text: String = "")
        throws -> UserEdit
    {
        try recording(originals.map { (photo: .takenAtLunch(), data: $0) }, typed: text).edit
    }

    func recording(_ photos: [(photo: ComposerDraft.Photo, data: Data)], typed text: String = "")
        throws -> (edit: UserEdit, draft: ComposerDraft)
    {
        let draft = ComposerDraft(
            mealId: UUID(), sentTextId: UUID(), text: TextDraft(text: text),
            photos: photos.map(\.photo))
        try keepDraft(
            draft,
            adding: Dictionary(uniqueKeysWithValues: photos.map { ($0.photo.id, $0.data) }))
        let sentAt = Date(timeIntervalSince1970: 1_790_046_660)
        return (.recordPhotoMeals(draft, sentAt: sentAt), draft)
    }

    static func downscaled(_ original: Data) -> Data {
        Data("縮小版:".utf8) + original
    }
}

extension ComposerDraft.Photo {
    static func takenAtLunch() -> ComposerDraft.Photo {
        taken(at: 12, 10, entry: .captured)
    }

    static func taken(
        at hour: Int, _ minute: Int, _ second: Int = 0, utcOffsetSeconds: Int = 32_400,
        entry: MealDraft.Entry = .picked
    ) -> ComposerDraft.Photo {
        ComposerDraft.Photo(
            id: UUID(),
            exif: .takenAt(
                PhotoExif.WallClock(
                    year: 2026, month: 9, day: 22, hour: hour, minute: minute, second: second),
                utcOffsetSeconds: utcOffsetSeconds),
            entry: entry, addedAt: .addedAt)
    }

    static func withoutTakenTime(
        entry: MealDraft.Entry = .picked, addedAt: Date = .addedAt
    ) -> ComposerDraft.Photo {
        ComposerDraft.Photo(id: UUID(), exif: .none, entry: entry, addedAt: addedAt)
    }
}

extension MealPhotos.Folders {
    static func temporary() -> MealPhotos.Folders {
        let root = FileManager.default.temporaryDirectory.appending(
            path: "NuToriCoreTests-\(UUID().uuidString)")
        return MealPhotos.Folders(
            originals: root.appending(path: "originals"),
            uploads: root.appending(path: "uploads"),
            fetched: root.appending(path: "fetched"),
            drafts: root.appending(path: "drafts")
        )
    }
}

extension Date {
    // 2026-09-22T13:00:00+09:00
    static let addedAt = Date(timeIntervalSince1970: 1_790_049_600)
}
