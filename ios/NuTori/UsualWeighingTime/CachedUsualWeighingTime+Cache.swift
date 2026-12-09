import NuToriCore
import SwiftData

extension CachedUsualWeighingTime: SingleCacheRow {
    nonisolated func record() -> UsualWeighingTime? {
        usualWeighingTime()
    }
}
