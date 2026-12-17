public struct CustomTargetWeightAssessment: Sendable, Equatable {
    public let startedOn: String
    public let outcome: Outcome

    public init(startedOn: String, outcome: Outcome) {
        self.startedOn = startedOn
        self.outcome = outcome
    }

    public enum Outcome: Sendable, Equatable {
        case accepted(Accepted)
        case rejected(
            reason: TargetWeightLimitReason, nearestAcceptedTargetWeightKilograms: Double?)
    }

    public struct Accepted: Sendable, Equatable {
        public let dailyGuide: DailyGuidePlan
        public let difficulty: GoalProposals.Pace
        public let dailyGuideDifferenceKilocalories: Int

        public init(
            dailyGuide: DailyGuidePlan,
            difficulty: GoalProposals.Pace,
            dailyGuideDifferenceKilocalories: Int
        ) {
            self.dailyGuide = dailyGuide
            self.difficulty = difficulty
            self.dailyGuideDifferenceKilocalories = dailyGuideDifferenceKilocalories
        }
    }
}
