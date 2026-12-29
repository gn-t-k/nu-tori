import NuToriCore
import SwiftData

extension CachedUsualMealTimes: SingleCacheRow {
    nonisolated func record() -> UsualMealTimes? {
        usualMealTimes()
    }
}
