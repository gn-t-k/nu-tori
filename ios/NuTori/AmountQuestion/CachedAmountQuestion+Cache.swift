import Foundation
import NuToriCore
import SwiftData

extension CachedAmountQuestion: KeyedCacheRow {
    nonisolated static func id(of record: AmountQuestion) -> UUID {
        record.mealId
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws
        -> CachedAmountQuestion?
    {
        var descriptor = FetchDescriptor<CachedAmountQuestion>(
            predicate: #Predicate { $0.mealId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> AmountQuestion? {
        amountQuestion()
    }
}
