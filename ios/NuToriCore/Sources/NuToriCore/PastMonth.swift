public struct PastMonth: Hashable, Sendable {
    public let firstDay: CalendarDay
    public let days: [Timeline.Day]

    static func newestFirst(_ days: ArraySlice<Timeline.Day>) -> [PastMonth] {
        Dictionary(grouping: days) {
            CalendarDay(year: $0.day.year, month: $0.day.month, day: 1)
        }
        .map { PastMonth(firstDay: $0, days: $1.sorted { $0.day > $1.day }) }
        .sorted { $0.firstDay > $1.firstDay }
    }
}
