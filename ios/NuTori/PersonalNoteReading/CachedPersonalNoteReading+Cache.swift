import Foundation
import NuToriCore
import SwiftData

extension CachedPersonalNoteReading: KeyedCacheRow {
    nonisolated static func id(of record: PersonalNoteReading) -> UUID {
        record.sentTextId
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws
        -> CachedPersonalNoteReading?
    {
        var descriptor = FetchDescriptor<CachedPersonalNoteReading>(
            predicate: #Predicate { $0.sentTextId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> PersonalNoteReading? {
        personalNoteReading()
    }
}
