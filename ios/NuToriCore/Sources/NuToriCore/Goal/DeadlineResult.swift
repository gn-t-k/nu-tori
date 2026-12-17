public struct DeadlineResult: Hashable, Sendable {
    public let deadlineWeightTrendKilograms: Double
    public let changeTenthsOfKilogram: Int
    public let remainingTenthsOfKilogram: Int

    init?(goal: Goal, records: GoalRecords) {
        guard let weightChange = goal.direction.weightChange,
            let trend = goal.deadlineConfirmation?.deadlineWeightTrendKilograms
                ?? records.trendKilograms(onOrBefore: weightChange.deadlineDay)
        else { return nil }
        self.init(goal: goal, deadlineWeightTrendKilograms: trend)
    }

    init?(goal: Goal, confirmation: Goal.DeadlineConfirmation) {
        self.init(
            goal: goal, deadlineWeightTrendKilograms: confirmation.deadlineWeightTrendKilograms)
    }

    private init?(goal: Goal, deadlineWeightTrendKilograms trend: Double) {
        let towardTarget: Double
        switch goal.direction {
        case .lose: towardTarget = trend - goal.targetWeightKilograms
        case .gain: towardTarget = goal.targetWeightKilograms - trend
        case .maintain: return nil
        }
        deadlineWeightTrendKilograms = trend
        changeTenthsOfKilogram = GoalText.tenths(trend - goal.startingWeightTrendKilograms)
        remainingTenthsOfKilogram = max(GoalText.tenths(towardTarget), 0)
    }

    public var text: String {
        "開始から \(GoalText.signedKilograms(tenths: changeTenthsOfKilogram))・目標まであと \(GoalText.kilograms(tenths: remainingTenthsOfKilogram))"
    }
}
