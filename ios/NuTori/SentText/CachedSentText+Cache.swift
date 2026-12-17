import Foundation
import NuToriCore
import SwiftData

extension CachedSentText: KeyedCacheRow {
    nonisolated static func id(of record: SentText) -> UUID {
        record.id
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws -> CachedSentText? {
        var descriptor = FetchDescriptor<CachedSentText>(
            predicate: #Predicate { $0.sentTextId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> SentText? {
        sentText()
    }
}
