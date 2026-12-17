import Foundation
import NuToriCore
import SwiftData

extension CachedMealEstimationStatus: KeyedCacheRow {
    nonisolated static func id(of record: MealEstimationStatusSyncing.Status) -> UUID {
        record.mealId
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws
        -> CachedMealEstimationStatus?
    {
        var descriptor = FetchDescriptor<CachedMealEstimationStatus>(
            predicate: #Predicate { $0.mealId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> MealEstimationStatusSyncing.Status? {
        estimationStatus().map { MealEstimationStatusSyncing.Status(mealId: mealId, status: $0) }
    }
}
