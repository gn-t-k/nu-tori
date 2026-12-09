import Foundation
import NuToriCore

enum PaywallStorefront {
    case storeKit
    #if DEBUG
        /// `SubscriptionStoreView` は本物の StoreKit で買い、StoreKit の口の偽物を通らないので、UI テストはこれで買う
        case fixed(purchase: (_ appAccountToken: UUID) async -> AppStorePurchaseAttempt)
    #endif
}
