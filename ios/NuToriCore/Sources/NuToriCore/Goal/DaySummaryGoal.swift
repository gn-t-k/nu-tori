public struct DaySummaryGoal: Hashable, Sendable {
    public let detail: String?
    public let nextGoal: NextGoal?

    public init?(day: CalendarDay, today: CalendarDay, records: GoalRecords) {
        guard
            let containing = DailyGuideForDay(
                on: day, goals: records.goals, dailyGuides: records.dailyGuides)?.goal
        else { return nil }
        let goal = Self.goal(containing, asOf: day)
        let status = GoalStatus(currentGoal: goal, goals: records.goals)
        detail = Self.detail(status: status, day: day, records: records)
        let isCurrent =
            CurrentGoal(today: today, goals: records.goals, dailyGuides: records.dailyGuides)?
            .goal.id == goal.id
        nextGoal =
            switch status {
            case .achievedBeforeDeadline, .deadlineReached: isCurrent ? .choose : nil
            case .maintainingAfterDeadline: isCurrent ? .set : nil
            case .noGoal, .inProgress: nil
            }
    }

    private static func goal(_ goal: Goal, asOf day: CalendarDay) -> Goal {
        let achievement = goal.achievement.flatMap { $0.achievedDay <= day ? $0 : nil }
        let deadlineConfirmation = goal.deadlineConfirmation.flatMap { confirmation in
            goal.direction.weightChange.map { day > $0.deadlineDay } == true ? confirmation : nil
        }
        return Goal(
            id: goal.id, startedDay: goal.startedDay,
            startingWeightTrendKilograms: goal.startingWeightTrendKilograms,
            targetWeightKilograms: goal.targetWeightKilograms, decidedAt: goal.decidedAt,
            timeZone: goal.timeZone, direction: goal.direction, achievement: achievement,
            deadlineConfirmation: deadlineConfirmation, closure: goal.closure,
            rests: goal.rests)
    }

    private static func detail(status: GoalStatus, day: CalendarDay, records: GoalRecords)
        -> String?
    {
        switch status {
        case .noGoal:
            return nil
        case .inProgress(let goal):
            guard goal.direction.weightChange != nil else {
                return GoalStateText.keepingWithBand(goal, day: day, records: records)
            }
            let progress = GoalProgress(goal: goal, today: day, weightTrend: records.weightTrend)
            let pace = GoalStateText.pace(goal, day: day, records: records).flatMap(paceText)
            let parts = [progress?.text, pace].compactMap(\.self)
            return parts.isEmpty ? nil : parts.joined(separator: "・")
        case .achievedBeforeDeadline(let goal):
            return GoalStateText.achieved(goal)
        case .deadlineReached(let goal):
            return GoalStateText.deadlineReached(goal, records: records)
        case .maintainingAfterDeadline(let goal, _):
            return GoalStateText.keepingWithBand(goal, day: day, records: records)
        }
    }

    private static func paceText(_ pace: Pace) -> String? {
        switch pace {
        case .onTrack: "間に合うペース"
        case .behind(let shortfall, _, _): "期限に \(GoalText.kilograms(tenths: shortfall)) 届かない"
        case .inconclusive, .pending, .unavailable, .maintenance: nil
        }
    }

    public enum NextGoal: Hashable, Sendable {
        case choose
        case set

        public var title: String {
            switch self {
            case .choose: "次の目標を選ぶ"
            case .set: "次の目標を立てる"
            }
        }
    }
}
