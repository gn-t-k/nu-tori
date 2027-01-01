public struct RecentDaysAverage: Hashable, Sendable {
    public let title: String
    public let kilocalories: String
    public let comparison: String?

    public init?(days: [Timeline.Day], today: CalendarDay) {
        let range = Self.days(before: today)
        let recorded = days.filter { range.contains($0.day) && $0.food.hasCompleteKilocalories }
        guard recorded.count >= Self.minimumRecordedDayCount,
            let average = WeekRecap.AverageFood(foods: recorded.map(\.food))
        else { return nil }
        title =
            recorded.count == Self.dayCount
            ? "直近\(Self.dayCount)日の平均"
            : "直近\(Self.dayCount)日のうち記録した\(recorded.count)日の平均"
        kilocalories = NutritionText.kilocalories(average.energyKilocalories)
        let guides = recorded.compactMap(\.dailyGuide?.energyKilocalories)
        comparison =
            guides.count == recorded.count
            ? Self.comparison(
                average.energyKilocalories,
                guide: Int((Double(guides.reduce(0, +)) / Double(guides.count)).rounded()))
            : nil
    }

    static func days(before today: CalendarDay) -> ClosedRange<CalendarDay> {
        today.advanced(by: -dayCount)...today.advanced(by: -1)
    }

    private static let dayCount = 7
    private static let minimumRecordedDayCount = 2
    private static let bandPercent = 5

    private static func comparison(_ average: Int, guide: Int) -> String {
        let difference = NutritionText.kilocalories(abs(average - guide))
        return
            switch GuideStanding(
                kilocalories: average, guide: guide, bandPercent: bandPercent, minimum: 0)
        {
        case .below: "目安より \(difference) 少ない"
        case .met: "目安どおり"
        case .over: "目安より \(difference) 多い"
        }
    }
}
