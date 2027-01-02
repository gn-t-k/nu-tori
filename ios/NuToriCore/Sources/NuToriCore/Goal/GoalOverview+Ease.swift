public import Foundation

extension GoalOverview {
    public enum Ease: Hashable, Sendable {
        case offered
        case resting(Resting)

        init?(status: GoalStatus, today: CalendarDay, dailyGuide: DailyGuide?) {
            guard case .inProgress(let goal) = status,
                let weightChange = goal.direction.weightChange
            else { return nil }
            if let rest = goal.rest(on: today) {
                self = .resting(
                    Resting(
                        rest: rest, deadlineDay: weightChange.deadlineDay, today: today,
                        dailyGuide: dailyGuide))
                return
            }
            guard today < weightChange.deadlineDay else { return nil }
            self = .offered
        }
    }

    public struct Resting: Hashable, Sendable {
        public let restId: UUID
        public let endConfirmation: String

        init(rest: Goal.Rest, deadlineDay: CalendarDay, today: CalendarDay, dailyGuide: DailyGuide?)
        {
            restId = rest.id
            let deadline = GoalText.monthDay(
                deadlineDay.advanced(by: -today.distance(to: rest.resumesDay)))
            let guide = dailyGuide.map {
                "1日の目安は \(NutritionText.kilocalories($0.energyKilocalories)) に、"
            }
            endConfirmation = "今日から\(guide ?? "")期限は \(deadline) になります。"
        }
    }
}
