public struct GoalLinkCapsule: Hashable, Sendable {
    public let progress: Double
    public let text: String

    public init?(status: GoalStatus, today: CalendarDay, weightTrend: WeightTrend?) {
        switch status {
        case .noGoal:
            return nil
        case .achievedBeforeDeadline:
            self.init(progress: 1, text: "達成しました")
        case .maintainingAfterDeadline(let goal, _):
            self.init(maintaining: goal)
        case .inProgress(let goal), .deadlineReached(let goal):
            switch goal.direction {
            case .maintain:
                self.init(maintaining: goal)
            case .lose, .gain:
                let wholeTenths = abs(
                    GoalText.tenths(
                        goal.targetWeightKilograms - goal.startingWeightTrendKilograms))
                let remainingTenths =
                    switch GoalProgress(goal: goal, today: today, weightTrend: weightTrend) {
                    case .weightChange(let remainingTenthsOfKilogram, _): remainingTenthsOfKilogram
                    case .maintain, nil: wholeTenths
                    }
                self.init(
                    progress: wholeTenths == 0
                        ? 1 : max(1 - Double(remainingTenths) / Double(wholeTenths), 0),
                    text: Self.restText(status: status, today: today)
                        ?? "あと \(GoalText.kilograms(tenths: remainingTenths))")
            }
        }
    }

    private init(progress: Double, text: String) {
        self.progress = progress
        self.text = text
    }

    private static func restText(status: GoalStatus, today: CalendarDay) -> String? {
        guard case .inProgress(let goal) = status else { return nil }
        return goal.rest(on: today).map {
            "休み中・\(GoalText.remainingDays(of: $0, on: today))"
        }
    }

    private init(maintaining goal: Goal) {
        self.init(
            progress: 1, text: "\(WeightAmountText.kilograms(goal.targetWeightKilograms)) を保つ")
    }

    public var progressPercent: Int {
        Int((progress * 100).rounded())
    }
}
