public enum GoalProposalsPlan: Sendable, Equatable {
    case maintain
    case weightChange(direction: GoalProposals.Direction, deadlineOn: String)
}
