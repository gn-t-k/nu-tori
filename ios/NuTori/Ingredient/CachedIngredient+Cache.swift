import Foundation
import NuToriCore
import SwiftData

extension CachedIngredient: KeyedCacheRow {
    nonisolated static func id(of record: Ingredient) -> UUID {
        record.id
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws -> CachedIngredient? {
        var descriptor = FetchDescriptor<CachedIngredient>(
            predicate: #Predicate { $0.ingredientId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> Ingredient? {
        ingredient()
    }
}
