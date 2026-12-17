import Foundation
import SwiftData

@Model
nonisolated final class CachedHealthDishWrite {
    @Attribute(.unique) var dishId: UUID
    var version: Int

    init(dishId: UUID, version: Int) {
        self.dishId = dishId
        self.version = version
    }
}

extension CachedHealthDishWrite {
    nonisolated static func find(dishId: UUID, in context: ModelContext) throws
        -> CachedHealthDishWrite?
    {
        var descriptor = FetchDescriptor<CachedHealthDishWrite>(
            predicate: #Predicate { $0.dishId == dishId })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated static func mark(dishId: UUID, version: Int, in context: ModelContext) throws {
        if let existing = try find(dishId: dishId, in: context) {
            existing.version = version
        } else {
            context.insert(CachedHealthDishWrite(dishId: dishId, version: version))
        }
    }

    nonisolated static func unmark(dishId: UUID, in context: ModelContext) throws {
        if let existing = try find(dishId: dishId, in: context) {
            context.delete(existing)
        }
    }
}
