import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport

extension MealPhotos {
    static func fixture(
        folders: Folders = .temporary(),
        uploader: MealPhotoUploaderMock = .ok(),
        transport: ClientTransportMock = .mealPhotos([:]),
        appBuildGate: AppBuildGate = .sample,
        errorReporting: ErrorReportingSessionMock = .ok()
    ) -> MealPhotos {
        MealPhotos(
            folders: folders,
            uploader: uploader,
            downscale: { Data("縮小版:".utf8) + $0 },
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
        let photos = originals.map { (photo: ComposerDraft.Photo.takenAtLunch(), data: $0) }
        let draft = ComposerDraft(
            mealId: UUID(), text: TextDraft(text: text), photos: photos.map(\.photo))
        try keepDraft(
            draft,
            adding: Dictionary(uniqueKeysWithValues: photos.map { ($0.photo.id, $0.data) }))
        return .recordCapturedMeal(draft, sentAt: Date(timeIntervalSince1970: 1_790_046_660))
    }

    static func downscaled(_ original: Data) -> Data {
        Data("縮小版:".utf8) + original
    }
}

extension ComposerDraft.Photo {
    static func takenAtLunch() -> ComposerDraft.Photo {
        ComposerDraft.Photo(
            id: UUID(),
            exif: .takenAt(
                PhotoExif.WallClock(year: 2026, month: 9, day: 22, hour: 12, minute: 10, second: 0),
                utcOffsetSeconds: 32_400))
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
