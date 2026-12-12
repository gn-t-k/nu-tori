import NuToriCore
import SwiftData

extension CachedUsualDishes: SingleCacheRow {
    nonisolated func record() -> UsualDishes? {
        usualDishes()
    }
}
