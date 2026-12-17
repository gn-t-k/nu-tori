public enum GoalSetupObservation: Sendable, Equatable {
    case opened(entry: Entry, isRestart: Bool, resumed: Bool)
    case closed(page: Page)
    case decided(choice: Choice, recalculated: Bool)
    case plansUnavailable(canBackCalculate: Bool?)

    public enum Entry: Sendable, Equatable {
        case noticeCard
        case unansweredNoticeLine
        case daySummary
        case weightScreen
        case chooseNextGoal
        case setNextGoal
        case switchGoal
    }

    public enum Page: Sendable, Equatable {
        case direction
        case deadline
        case missingValues
        case proposals
        case customTargetWeight
        case maintenance
        case loseUnavailable
        case stopped
        case awaitingPreview
    }

    public enum Choice: Sendable, Equatable {
        case gentle
        case standard
        case hard
        case custom
        case maintain
    }
}
