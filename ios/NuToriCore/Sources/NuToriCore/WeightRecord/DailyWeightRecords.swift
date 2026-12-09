public struct DailyWeightRecords: Sendable {
    public let latest: [RepresentativeWeight]
    public let all: [RepresentativeWeight]

    public init(weightRecords: [WeightRecord], firstDay: CalendarDay) {
        all = RepresentativeWeight.daily(of: weightRecords.filter { $0.day >= firstDay }).reversed()
        let latestDayCount = 5
        latest = Array(all.prefix(latestDayCount))
    }

    public var hasMore: Bool { all.count > latest.count }
}
