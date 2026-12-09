public import Foundation

public struct GoalNotice: Hashable, Sendable {
    public let goal: Goal
    public let kind: Kind
    public let unavailability: Goal.EndReason?

    public init(goal: Goal, kind: Kind, unavailability: Goal.EndReason?) {
        self.goal = goal
        self.kind = kind
        self.unavailability = unavailability
    }

    public enum Kind: Hashable, Sendable {
        case achieved(Goal.Achievement)
        case deadlineReached(Goal.DeadlineConfirmation)
        case movedToMaintenance(previous: Goal)

        var idPrefix: String {
            switch self {
            case .achieved: "achieved"
            case .deadlineReached: "deadline"
            case .movedToMaintenance: "maintenance"
            }
        }
    }

    public var issuedAt: Date {
        switch kind {
        case .achieved(let achievement): achievement.judgedAt
        case .deadlineReached(let confirmation): confirmation.confirmedAt
        case .movedToMaintenance: goal.decidedAt
        }
    }

    public var timeZone: TimeZone {
        switch kind {
        case .achieved(let achievement): achievement.timeZone
        case .deadlineReached(let confirmation): confirmation.timeZone
        case .movedToMaintenance: goal.timeZone
        }
    }

    public var headline: String {
        switch kind {
        case .achieved: "目標を達成しました"
        case .deadlineReached: "期限の\(deadlineText(of: goal))を迎えました"
        case .movedToMaintenance: "今の体重を保つ目標に切り替えました"
        }
    }

    public var body: String {
        switch kind {
        case .achieved(let achievement):
            let daysEarly =
                goal.direction.weightChange.map {
                    achievement.achievedDay.distance(to: $0.deadlineDay)
                } ?? 0
            let target = WeightAmountText.kilograms(goal.targetWeightKilograms)
            return daysEarly > 0
                ? "期限の\(deadlineText(of: goal))より \(daysEarly) 日早く、体重の傾向が \(target) に届きました。"
                : "期限の\(deadlineText(of: goal))に、体重の傾向が \(target) に届きました。"
        case .deadlineReached(let confirmation):
            let result = DeadlineResult(goal: goal, confirmation: confirmation)
            let monday = goal.direction.weightChange.map(\.deadlineDay.firstMondayAfter)
            return (result.map { "\($0.text) でした。" } ?? "")
                + (monday.map {
                    "選ばなければ、\(GoalText.monthDay($0))（月）から今の体重を保つ目標で続けます。"
                } ?? "")
        case .movedToMaintenance(let previous):
            return
                "\(deadlineText(of: previous))の期限のあと次の目標を選ばなかったので、\(WeightAmountText.kilograms(goal.targetWeightKilograms)) を保つ目標で続けています。"
        }
    }

    public var actionTitle: String {
        switch kind {
        case .achieved, .deadlineReached: "次の目標を選ぶ"
        case .movedToMaintenance: "次の目標を立てる"
        }
    }

    public var setupEntry: GoalSetupObservation.Entry {
        switch kind {
        case .achieved, .deadlineReached: .chooseNextGoal
        case .movedToMaintenance: .setNextGoal
        }
    }

    public var unavailableText: String? {
        unavailability.map {
            switch $0 {
            case .switched: "次の目標を決めたので、ここからは選べません。"
            case .movedToMaintenance: "今の体重を保つ目標に切り替わったので、ここからは選べません。"
            }
        }
    }

    static func notices(goals: [Goal], currentGoalId: UUID?) -> [GoalNotice] {
        goals.flatMap { goal -> [GoalNotice] in
            let unavailability = goal.id == currentGoalId ? nil : goal.closure?.endReason
            var kinds: [Kind] = []
            switch (goal.achievement, goal.deadlineConfirmation) {
            case (let achievement?, let confirmation?):
                kinds.append(
                    achievement.judgedAt <= confirmation.confirmedAt
                        ? .achieved(achievement) : .deadlineReached(confirmation))
            case (let achievement?, nil): kinds.append(.achieved(achievement))
            case (nil, let confirmation?): kinds.append(.deadlineReached(confirmation))
            case (nil, nil): break
            }
            if let previous = goal.goalMovedToMaintenance(from: goals) {
                kinds.append(.movedToMaintenance(previous: previous))
            }
            return kinds.map { GoalNotice(goal: goal, kind: $0, unavailability: unavailability) }
        }
    }

    private func deadlineText(of goal: Goal) -> String {
        goal.direction.weightChange.map { GoalText.monthDay($0.deadlineDay) } ?? ""
    }
}
