import NuToriCore
import SwiftData

extension CachedSubscriptionStatus: SingleCacheRow {
    nonisolated func record() -> SubscriptionStatus? {
        subscriptionStatus()
    }
}
