import NuToriCore

enum TrialBuild {
    static func showsSwitches() async -> Bool {
        await AppUpdateDestination.forThisInstall() == .testFlight
    }
}
