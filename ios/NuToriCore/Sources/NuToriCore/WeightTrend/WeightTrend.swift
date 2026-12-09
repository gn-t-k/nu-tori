public struct WeightTrend: Hashable, Sendable {
    public let days: [Day]

    public static let minimumRecordedDaysToShow = 7

    public init(days: [Day]) {
        self.days = days
    }

    public struct Day: Hashable, Sendable {
        public let day: CalendarDay
        public let kilograms: Double

        public init(day: CalendarDay, kilograms: Double) {
            self.day = day
            self.kilograms = kilograms
        }
    }
}
