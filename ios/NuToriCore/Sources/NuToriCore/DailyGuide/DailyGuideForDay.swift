public import NuToriAPI

// サーバーと同じ手順（`docs/agents/shared-rules.md` の「その日の1日の目安」）
public struct DailyGuideForDay: Hashable, Sendable {
    public let goal: Goal
    public let dailyGuide: DailyGuide?
    public let rest: Goal.Rest?

    public var amounts: DailyGuidePlan? { rest?.dailyGuide ?? dailyGuide?.amounts }

    public init?(on day: CalendarDay, goals: [Goal], dailyGuides: [DailyGuide]) {
        let containing = goals.filter { goal in
            goal.startedDay <= day && (goal.closure.map { $0.endedDay > day } ?? true)
        }
        guard
            let goal = containing.max(by: { lhs, rhs in
                (lhs.startedDay, lhs.decidedAt) < (rhs.startedDay, rhs.decidedAt)
            })
        else {
            return nil
        }
        self.goal = goal
        rest = goal.rest(on: day)
        dailyGuide =
            dailyGuides
            .filter { $0.goalId == goal.id && $0.effectiveDay <= day }
            .max { $0.effectiveDay < $1.effectiveDay }
    }
}
