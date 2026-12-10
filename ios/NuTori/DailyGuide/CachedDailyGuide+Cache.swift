import Foundation
import NuToriCore
import SwiftData

extension CachedDailyGuide: KeyedCacheRow {
    nonisolated static func id(of record: DailyGuide) -> UUID {
        record.id
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws -> CachedDailyGuide? {
        var descriptor = FetchDescriptor<CachedDailyGuide>(
            predicate: #Predicate { $0.guideId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> DailyGuide? {
        dailyGuide()
    }
}
