public struct GoalOverview: Hashable, Sendable {
    public let status: GoalStatus
    public let card: Card
    public let currentDailyGuide: DailyGuide?
    public var currentDailyGuideSince: String? {
        currentDailyGuide.map { "\(GoalText.monthDay($0.effectiveDay))から" }
    }
    public let weightChart: WeightChart
    public let energyChart: EnergyChart?
    public let recapWeekMonday: CalendarDay
    public let pastGoals: [PastGoal]

    public init?(today: CalendarDay, records: GoalRecords) {
        guard
            let current = CurrentGoal(
                today: today, goals: records.goals, dailyGuides: records.dailyGuides)
        else { return nil }
        let goal = current.goal
        let status = GoalStatus(currentGoal: goal, goals: records.goals)
        guard let card = Card(status: status, today: today, records: records) else { return nil }
        self.status = status
        self.card = card
        currentDailyGuide = current.dailyGuide
        weightChart = WeightChart(status: status, goal: goal, today: today, records: records)
        energyChart = EnergyChart(
            status: status, today: today, dailyGuide: current.dailyGuide, records: records)
        let latestReviewedMonday = records.weeklyReviews
            .map(\.effectiveDay)
            .filter { $0.advanced(by: -1) >= goal.startedDay && $0 <= today }
            .max()
        recapWeekMonday = latestReviewedMonday?.advanced(by: -7) ?? today.startOfWeek
        pastGoals = records.goals
            .filter { $0.id != goal.id }
            .sorted { ($0.startedDay, $0.decidedAt) > ($1.startedDay, $1.decidedAt) }
            .compactMap { PastGoal(goal: $0, records: records) }
    }
}
