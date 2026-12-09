import Foundation
import NuToriCore

extension GoalSetupHealthReader {
    static let ownBundleId = "app.nu-tori.example"
    static let fixtureTimeZone = TimeZone(identifier: "Asia/Tokyo")!

    static func fixture(
        healthStore: HealthStoreMock,
        errorReporting: ErrorReportingSessionMock = .ok()
    ) -> GoalSetupHealthReader {
        GoalSetupHealthReader(
            healthStore: healthStore,
            ownBundleId: ownBundleId,
            timeZone: { fixtureTimeZone },
            now: { Date(timeIntervalSince1970: 1_767_225_600) },
            errorReporting: errorReporting
        )
    }
}
