public import Foundation

extension GoalOverview {
    public enum Ease: Hashable, Sendable {
        case offered
        case resting(Resting)

        init?(status: GoalStatus, today: CalendarDay, dailyGuide: DailyGuide?) {
            switch status {
            case .inProgress(let goal):
                guard let deadlineDay = goal.direction.weightChange?.deadlineDay else { return nil }
                if let rest = goal.rest(on: today) {
                    self = .resting(
                        Resting(
                            rest: rest, deadlineDay: deadlineDay, today: today,
                            dailyGuide: dailyGuide))
                    return
                }
                guard today < deadlineDay, !goal.hasUnfinishedRest(on: today) else { return nil }
                self = .offered
            case .achievedBeforeDeadline(let goal):
                guard let rest = goal.rest(on: today) else { return nil }
                self = .resting(
                    Resting(rest: rest, deadlineDay: nil, today: today, dailyGuide: dailyGuide))
            case .noGoal, .deadlineReached, .maintainingAfterDeadline:
                return nil
            }
        }
    }

    public struct Resting: Hashable, Sendable {
        public let restId: UUID
        public let endConfirmation: String

        init(
            rest: Goal.Rest, deadlineDay: CalendarDay?, today: CalendarDay, dailyGuide: DailyGuide?
        ) {
            restId = rest.id
            let guide = dailyGuide.map {
                "1日の目安は \(NutritionText.kilocalories($0.energyKilocalories)) に"
            }
            let deadline = deadlineDay.map {
                let day = $0.advanced(by: -today.distance(to: rest.resumesDay))
                return "期限は \(GoalText.monthDay(day)) に"
            }
            let changes = [guide, deadline].compactMap(\.self).joined(separator: "、")
            endConfirmation = "今日から\(changes)なります。"
        }
    }
}
