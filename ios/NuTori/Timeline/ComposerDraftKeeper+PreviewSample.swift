#if DEBUG
    import Foundation
    import NuToriAPI
    import NuToriCore

    extension ComposerDraftKeeper {
        static func sampleEmpty() -> ComposerDraftKeeper {
            let root = FileManager.default.temporaryDirectory.appending(
                path: "preview-composer-draft-\(UUID().uuidString)")
            return ComposerDraftKeeper(
                photos: MealPhotos(
                    folders: MealPhotos.Folders(
                        originals: root.appending(path: "originals"),
                        uploads: root.appending(path: "uploads"),
                        fetched: root.appending(path: "fetched"),
                        drafts: root.appending(path: "drafts")),
                    uploader: UITestMealPhotoUploader(),
                    downscale: { $0 },
                    client: NuToriAPIClient(
                        environment: .development,
                        appBuildGate: AppBuildGate(build: 1) { _ in },
                        sessionToken: { nil }),
                    errorReporting: PlaceholderErrorReportingSession()),
                isRecorded: { _ in false },
                errorReporting: PlaceholderErrorReportingSession(), now: { .now })
        }
    }
#endif
