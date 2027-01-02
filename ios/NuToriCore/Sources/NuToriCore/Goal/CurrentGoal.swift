public import NuToriAPI

public struct CurrentGoal: Hashable, Sendable {
    public let goal: Goal
    public let dailyGuide: DailyGuide?
    public let rest: Goal.Rest?

    public var amounts: DailyGuidePlan? { rest?.dailyGuide ?? dailyGuide?.amounts }

    public init?(today: CalendarDay, goals: [Goal], dailyGuides: [DailyGuide]) {
        guard
            let goal = DailyGuideForDay(on: today, goals: goals, dailyGuides: dailyGuides)?.goal
                ?? goals.first(where: { $0.closure == nil })
        else { return nil }
        self.goal = goal
        rest = goal.rest(on: today)
        let guides = dailyGuides.filter { $0.goalId == goal.id }.sorted {
            $0.effectiveDay < $1.effectiveDay
        }
        dailyGuide = guides.last { $0.effectiveDay <= today } ?? guides.first
    }
}
