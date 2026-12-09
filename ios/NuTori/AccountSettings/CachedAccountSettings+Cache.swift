import NuToriCore
import SwiftData

extension CachedAccountSettings: SingleCacheRow {
    nonisolated func record() -> AccountSettings? {
        accountSettings()
    }
}
