import AppIntents
import NuToriCore

struct StartCameraIntent: AppIntent {
    static var title: LocalizedStringResource { "撮る" }
    static var supportedModes: IntentModes { .foreground(.immediate) }

    func perform() async throws -> some IntentResult {
        QuickStartStore.put(.camera)
        return .result(opensIntent: OpenURLIntent(QuickStart.camera.url))
    }
}
