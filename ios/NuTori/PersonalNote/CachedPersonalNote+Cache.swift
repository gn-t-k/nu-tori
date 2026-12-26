import Foundation
import NuToriCore
import SwiftData

extension CachedPersonalNote: KeyedCacheRow {
    nonisolated static func id(of record: PersonalNote) -> UUID {
        record.id
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws
        -> CachedPersonalNote?
    {
        var descriptor = FetchDescriptor<CachedPersonalNote>(
            predicate: #Predicate { $0.noteId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> PersonalNote? {
        personalNote()
    }
}
