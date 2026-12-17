public enum GoalDecision: Sendable, Equatable {
    case decided([SyncChange])
    case recalculated(GoalProposals)
    case customTargetWeightRejected(
        startedOn: String, reason: TargetWeightLimitReason,
        nearestAcceptedTargetWeightKilograms: Double?)
}
