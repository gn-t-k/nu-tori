public import Foundation

public enum AppUpdateDestination: Sendable, Equatable {
    /// appId は App Store がアプリに振る番号（`AppTransaction.appID`）で、App Store から入れた版でないと分からない
    case appStore(appId: UInt64?)
    case testFlight

    public var url: URL {
        switch self {
        case .appStore(let appId?):
            URL(string: "https://apps.apple.com/app/id\(appId)")!
        case .appStore(nil):
            URL(string: "itms-apps://apps.apple.com")!
        case .testFlight:
            URL(string: "itms-beta://")!
        }
    }
}
