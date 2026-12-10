public enum GoalSetupPage: Sendable, Hashable {
    case direction
    case deadline
    case awaitingPreview
    case missingValues
    case proposals
    case customTargetWeight
    case maintenance
    case loseUnavailable
    case stopped(StopPlace)

    public enum StopPlace: Sendable, Hashable {
        case beforeMissingValues
        case beforeProposals
    }
}
