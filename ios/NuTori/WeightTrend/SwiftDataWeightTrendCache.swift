import NuToriCore
import SwiftData

nonisolated struct SwiftDataWeightTrendCache: SingleRecordCache {
    let context: ModelContext

    func read() throws -> WeightTrend? {
        CachedWeightTrendDay.weightTrend(
            of: try context.fetch(FetchDescriptor<CachedWeightTrendDay>()))
    }

    func write(_ trend: WeightTrend) throws {
        var rows = Dictionary(
            try context.fetch(FetchDescriptor<CachedWeightTrendDay>()).map { ($0.day, $0) },
            uniquingKeysWith: { first, _ in first })
        for day in trend.days {
            if let row = rows.removeValue(forKey: day.day.yearMonthDay) {
                row.kilograms = day.kilograms
            } else {
                context.insert(CachedWeightTrendDay(day))
            }
        }
        for row in rows.values {
            context.delete(row)
        }
    }

    func clear() throws {
        try context.deleteAll(CachedWeightTrendDay.self)
    }
}
