public struct GoalRecords: Sendable {
    public let goals: [Goal]
    public let dailyGuides: [DailyGuide]
    public let expenditureEstimates: [ExpenditureEstimate]
    public let weeklyReviews: [WeeklyReview]
    public let weightTrend: WeightTrend?
    public let weightRecords: [WeightRecord]

    public init(
        goals: [Goal], dailyGuides: [DailyGuide], expenditureEstimates: [ExpenditureEstimate],
        weeklyReviews: [WeeklyReview], weightTrend: WeightTrend?, weightRecords: [WeightRecord]
    ) {
        self.goals = goals
        self.dailyGuides = dailyGuides
        self.expenditureEstimates = expenditureEstimates
        self.weeklyReviews = weeklyReviews
        self.weightTrend = weightTrend
        self.weightRecords = weightRecords
    }

    func trendKilograms(onOrBefore day: CalendarDay) -> Double? {
        weightTrend?.days.last { $0.day <= day }?.kilograms
    }
}
