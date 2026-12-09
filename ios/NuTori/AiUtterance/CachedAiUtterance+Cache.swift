import Foundation
import NuToriCore
import SwiftData

extension CachedAiUtterance: KeyedCacheRow {
    nonisolated static func id(of record: AiUtterance) -> UUID {
        record.id
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws -> CachedAiUtterance? {
        var descriptor = FetchDescriptor<CachedAiUtterance>(
            predicate: #Predicate { $0.utteranceId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> AiUtterance? {
        aiUtterance()
    }
}
