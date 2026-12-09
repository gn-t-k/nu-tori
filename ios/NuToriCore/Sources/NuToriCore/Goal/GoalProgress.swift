public enum GoalProgress: Hashable, Sendable {
    case weightChange(remainingTenthsOfKilogram: Int, remainingDays: Int)
    case maintain(targetKilograms: Double)

    public init?(goal: Goal, today: CalendarDay, weightTrend: WeightTrend?) {
        let weightChange: Goal.WeightChange
        let towardTarget: Double
        let trend = weightTrend?.days.last { $0.day <= today }?.kilograms
        switch goal.direction {
        case .maintain:
            self = .maintain(targetKilograms: goal.targetWeightKilograms)
            return
        case .lose(let change):
            guard let trend else { return nil }
            weightChange = change
            towardTarget = trend - goal.targetWeightKilograms
        case .gain(let change):
            guard let trend else { return nil }
            weightChange = change
            towardTarget = goal.targetWeightKilograms - trend
        }
        self = .weightChange(
            remainingTenthsOfKilogram: max(Int((towardTarget * 10).rounded()), 0),
            remainingDays: max(today.distance(to: weightChange.deadlineDay) + 1, 0))
    }

    public init?(
        today: CalendarDay, goals: [Goal], dailyGuides: [DailyGuide], weightTrend: WeightTrend?
    ) {
        guard let found = DailyGuideForDay(on: today, goals: goals, dailyGuides: dailyGuides)
        else { return nil }
        self.init(goal: found.goal, today: today, weightTrend: weightTrend)
    }

    public var text: String {
        switch self {
        case .weightChange(let tenths, let days):
            "あと \(tenths / 10).\(tenths % 10) kg・あと \(days) 日"
        case .maintain(let kilograms):
            "\(WeightAmountText.kilograms(kilograms)) を保つ"
        }
    }
}
