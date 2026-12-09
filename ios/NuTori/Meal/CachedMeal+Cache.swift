import Foundation
import NuToriCore
import SwiftData

extension CachedMeal: KeyedCacheRow {
    nonisolated static func id(of record: Meal) -> UUID {
        record.id
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws -> CachedMeal? {
        var descriptor = FetchDescriptor<CachedMeal>(predicate: #Predicate { $0.mealId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> Meal? {
        meal()
    }
}
