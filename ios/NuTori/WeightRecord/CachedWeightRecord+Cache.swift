import Foundation
import NuToriCore
import SwiftData

extension CachedWeightRecord: KeyedCacheRow {
    nonisolated static func id(of record: WeightRecord) -> UUID {
        record.id
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws -> CachedWeightRecord? {
        var descriptor = FetchDescriptor<CachedWeightRecord>(
            predicate: #Predicate { $0.recordId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> WeightRecord? {
        weightRecord()
    }
}
