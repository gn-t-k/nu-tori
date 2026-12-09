public struct WeightTrendSpeed: Hashable, Sendable {
    public let tenthsOfKilogram: Int

    public init?(on day: CalendarDay, trend: WeightTrend?, weightRecords: [WeightRecord]) {
        let recordedDayCount = RepresentativeWeight.daily(of: weightRecords).count {
            $0.day <= day
        }
        guard recordedDayCount >= WeightTrend.minimumRecordedDaysToShow,
            let trendDays = trend?.days,
            let current = trendDays.first(where: { $0.day == day }),
            let weekAgo = trendDays.first(where: { $0.day == day.advanced(by: -7) })
        else {
            return nil
        }
        tenthsOfKilogram = Int(((current.kilograms - weekAgo.kilograms) * 10).rounded())
    }

    public var text: String {
        let sign =
            if tenthsOfKilogram > 0 {
                "+"
            } else if tenthsOfKilogram < 0 {
                "−"
            } else {
                "±"
            }
        let magnitude = abs(tenthsOfKilogram)
        return "1週間で \(sign)\(magnitude / 10).\(magnitude % 10) kg"
    }
}
