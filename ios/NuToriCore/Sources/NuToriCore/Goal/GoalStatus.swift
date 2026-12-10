public enum GoalStatus: Hashable, Sendable {
    case noGoal
    case inProgress(Goal)
    case achievedBeforeDeadline(Goal)
    case deadlineReached(Goal)
    case maintainingAfterDeadline(Goal, previous: Goal)

    public init(currentGoal: Goal?, goals: [Goal]) {
        guard let goal = currentGoal else {
            self = .noGoal
            return
        }
        if let previous = goal.goalMovedToMaintenance(from: goals) {
            self = .maintainingAfterDeadline(goal, previous: previous)
            return
        }
        switch (goal.achievement, goal.deadlineConfirmation) {
        case (let achievement?, let confirmation?):
            self =
                achievement.judgedAt <= confirmation.confirmedAt
                ? .achievedBeforeDeadline(goal) : .deadlineReached(goal)
        case (.some, nil):
            self = .achievedBeforeDeadline(goal)
        case (nil, .some):
            self = .deadlineReached(goal)
        case (nil, nil):
            self = .inProgress(goal)
        }
    }
}
