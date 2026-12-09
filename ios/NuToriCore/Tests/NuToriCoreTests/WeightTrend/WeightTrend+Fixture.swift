import NuToriCore

extension WeightTrend {
    static func starting(_ firstDay: CalendarDay, kilograms: [Double]) -> WeightTrend {
        WeightTrend(
            days: kilograms.enumerated().map { offset, kilograms in
                Day(day: firstDay.advanced(by: offset), kilograms: kilograms)
            })
    }
}
