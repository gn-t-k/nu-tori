import NuToriCore
import StoreKit

extension AppUpdateDestination {
    static func forThisInstall() async -> AppUpdateDestination {
        #if DEBUG
            return .appStore(appId: nil)
        #else
            guard let transaction = try? await AppTransaction.shared.unsafePayloadValue else {
                return .appStore(appId: nil)
            }
            // TestFlight から入れた版は、sandbox の環境になる
            if transaction.environment == .sandbox {
                return .testFlight
            }
            return .appStore(appId: transaction.appID)
        #endif
    }
}
