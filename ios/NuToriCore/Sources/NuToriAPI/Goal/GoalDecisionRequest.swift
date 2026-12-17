public import Foundation

public struct GoalDecisionRequest: Sendable, Equatable {
    public let requestId: UUID
    public let startedOn: String
    public let choice: Choice
    public let shownTargetWeightKilograms: Double
    public let shownDailyGuide: DailyGuidePlan
    public let rejectedCustomTargetWeightCount: Int

    public init(
        requestId: UUID,
        startedOn: String,
        choice: Choice,
        shownTargetWeightKilograms: Double,
        shownDailyGuide: DailyGuidePlan,
        rejectedCustomTargetWeightCount: Int
    ) {
        self.requestId = requestId
        self.startedOn = startedOn
        self.choice = choice
        self.shownTargetWeightKilograms = shownTargetWeightKilograms
        self.shownDailyGuide = shownDailyGuide
        self.rejectedCustomTargetWeightCount = rejectedCustomTargetWeightCount
    }

    public enum Choice: Sendable, Equatable {
        case maintain
        case proposal(
            direction: GoalProposals.Direction, deadlineOn: String, pace: GoalProposals.Pace)
        case custom(
            direction: GoalProposals.Direction, deadlineOn: String, targetWeightKilograms: Double)
    }
}
