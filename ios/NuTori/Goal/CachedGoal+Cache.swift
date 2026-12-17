import Foundation
import NuToriCore
import SwiftData

extension CachedGoal: KeyedCacheRow {
    nonisolated static func id(of record: Goal) -> UUID {
        record.id
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws -> CachedGoal? {
        var descriptor = FetchDescriptor<CachedGoal>(predicate: #Predicate { $0.goalId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> Goal? {
        goal()
    }
}
