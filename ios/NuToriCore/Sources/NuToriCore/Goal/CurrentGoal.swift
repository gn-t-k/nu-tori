public struct CurrentGoal: Hashable, Sendable {
    public let goal: Goal
    public let dailyGuide: DailyGuide?

    public init?(today: CalendarDay, goals: [Goal], dailyGuides: [DailyGuide]) {
        guard
            let goal = DailyGuideForDay(on: today, goals: goals, dailyGuides: dailyGuides)?.goal
                ?? goals.first(where: { $0.closure == nil })
        else { return nil }
        self.goal = goal
        let guides = dailyGuides.filter { $0.goalId == goal.id }.sorted {
            $0.effectiveDay < $1.effectiveDay
        }
        dailyGuide = guides.last { $0.effectiveDay <= today } ?? guides.first
    }
}
