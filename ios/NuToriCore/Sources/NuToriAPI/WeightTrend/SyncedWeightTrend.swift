public struct SyncedWeightTrend: Sendable, Equatable {
    public let days: [Day]

    public init(days: [Day]) {
        self.days = days
    }

    public struct Day: Sendable, Equatable {
        public let calendarDay: String
        public let trendKilograms: Double

        public init(calendarDay: String, trendKilograms: Double) {
            self.calendarDay = calendarDay
            self.trendKilograms = trendKilograms
        }
    }
}
