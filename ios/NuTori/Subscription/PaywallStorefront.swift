import Foundation
import NuToriCore

enum PaywallStorefront {
    case storeKit
    #if DEBUG
        case fixed(purchase: (_ appAccountToken: UUID) async -> AppStorePurchaseAttempt)
    #endif
}
