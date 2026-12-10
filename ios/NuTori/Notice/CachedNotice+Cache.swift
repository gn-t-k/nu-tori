import Foundation
import NuToriCore
import SwiftData

extension CachedNotice: KeyedCacheRow {
    nonisolated static func id(of record: Notice) -> UUID {
        record.id
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws -> CachedNotice? {
        var descriptor = FetchDescriptor<CachedNotice>(predicate: #Predicate { $0.noticeId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> Notice? {
        notice()
    }
}
