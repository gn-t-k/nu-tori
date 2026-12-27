import Foundation
import NuToriCore
import SwiftData

extension CachedMealFeedback: KeyedCacheRow {
    nonisolated static func id(of record: MealFeedback) -> UUID {
        record.mealId
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws -> CachedMealFeedback? {
        var descriptor = FetchDescriptor<CachedMealFeedback>(
            predicate: #Predicate { $0.mealId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> MealFeedback? {
        mealFeedback()
    }
}
