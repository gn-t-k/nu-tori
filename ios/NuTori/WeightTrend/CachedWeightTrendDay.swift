import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedWeightTrendDay {
    @Attribute(.unique) var day: String
    var kilograms: Double

    init(_ trendDay: WeightTrend.Day) {
        day = trendDay.day.yearMonthDay
        kilograms = trendDay.kilograms
    }

    func trendDay() -> WeightTrend.Day? {
        CalendarDay(yearMonthDay: day).map { WeightTrend.Day(day: $0, kilograms: kilograms) }
    }

    static func weightTrend(of rows: [CachedWeightTrendDay]) -> WeightTrend? {
        let days = rows.compactMap { $0.trendDay() }.sorted { $0.day < $1.day }
        return days.isEmpty ? nil : WeightTrend(days: days)
    }
}
