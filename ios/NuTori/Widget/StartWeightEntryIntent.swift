import AppIntents
import NuToriCore

struct StartWeightEntryIntent: AppIntent {
    static var title: LocalizedStringResource { "体重" }
    static var supportedModes: IntentModes { .foreground(.immediate) }

    func perform() async throws -> some IntentResult {
        QuickStartStore.put(.weightEntry)
        return .result(opensIntent: OpenURLIntent(QuickStart.weightEntry.url))
    }
}
