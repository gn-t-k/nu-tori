public import NuToriAPI

public struct GoalEaseOffer: Sendable, Equatable {
    public let choices: [Choice]
    public private(set) var selected: Choice
    public let isRecalculated: Bool
    public let currentGoal: GoalEaseOptions.CurrentGoal
    let startedOn: String
    private let startedDay: CalendarDay
    private let currentDeadlineDay: CalendarDay

    public init?(_ options: GoalEaseOptions, keeping previous: Choice?) {
        guard let currentGoal = options.currentGoal,
            let startedDay = CalendarDay(yearMonthDay: options.startedOn),
            let currentDeadlineDay = CalendarDay(yearMonthDay: currentGoal.deadlineOn)
        else { return nil }
        let rests = options.rests.compactMap(Choice.init)
        let slowerPace = options.slowerPace.flatMap(Choice.init)
        let choices =
            switch currentGoal.direction {
            case .lose: rests + [slowerPace].compactMap(\.self)
            case .gain: [slowerPace].compactMap(\.self) + rests
            }
        guard let selected = choices.first(where: { $0.id == previous?.id }) ?? choices.first
        else { return nil }
        self.choices = choices
        self.selected = selected
        isRecalculated = previous != nil
        self.currentGoal = currentGoal
        startedOn = options.startedOn
        self.startedDay = startedDay
        self.currentDeadlineDay = currentDeadlineDay
    }

    func selecting(_ id: Choice.ID) -> GoalEaseOffer {
        var offer = self
        offer.selected = choices.first { $0.id == id } ?? selected
        return offer
    }

    public struct Choice: Sendable, Equatable, Identifiable {
        public let plan: Plan
        let deadlineDay: CalendarDay

        public var id: ID {
            switch plan {
            case .rest(let rest, _): .rest(days: rest.days)
            case .slowerPace: .slowerPace
            }
        }

        public var dailyGuide: DailyGuidePlan {
            switch plan {
            case .rest(let rest, _): rest.dailyGuide
            case .slowerPace(let slowerPace): slowerPace.dailyGuide
            }
        }

        init?(_ rest: GoalEaseOptions.Rest) {
            guard let resumesDay = CalendarDay(yearMonthDay: rest.resumesOn),
                let deadlineDay = CalendarDay(yearMonthDay: rest.deadlineOn)
            else { return nil }
            plan = .rest(rest, resumesDay: resumesDay)
            self.deadlineDay = deadlineDay
        }

        init?(_ slowerPace: GoalEaseOptions.SlowerPace) {
            guard let deadlineDay = CalendarDay(yearMonthDay: slowerPace.deadlineOn) else {
                return nil
            }
            plan = .slowerPace(slowerPace)
            self.deadlineDay = deadlineDay
        }

        public enum Plan: Sendable, Equatable {
            case rest(GoalEaseOptions.Rest, resumesDay: CalendarDay)
            case slowerPace(GoalEaseOptions.SlowerPace)
        }

        public enum ID: Sendable, Hashable {
            case rest(days: Int)
            case slowerPace
        }
    }
}

extension GoalEaseOffer {
    public func title(of choice: Choice) -> String {
        switch choice.plan {
        case .rest(let rest, _): Self.restTitle(rest)
        case .slowerPace: "ペースをゆるめる"
        }
    }

    public func note(of choice: Choice) -> String {
        switch choice.plan {
        case .rest:
            return "体重を保つ量にする"
        case .slowerPace:
            let verb =
                switch currentGoal.direction {
                case .lose: "減らす"
                case .gain: "増やす"
                }
            // サーバーは期限を長さの上限までしか延ばさず、そのときは半分にならない
            let isHalved =
                startedDay.distance(to: choice.deadlineDay) + 1
                == (startedDay.distance(to: currentDeadlineDay) + 1) * 2
            return "\(verb)速さを\(isHalved ? "半分に" : "落とす")"
        }
    }

    public func differenceText(of choice: Choice) -> String {
        GoalText.signedKilocalories(
            choice.dailyGuide.energyKilocalories - currentGoal.dailyGuide.energyKilocalories)
    }

    public var dailyGuideText: [String] {
        let energy = NutritionText.kilocalories(selected.dailyGuide.energyKilocalories)
        switch selected.plan {
        case .rest(_, let resumesDay):
            let current = NutritionText.kilocalories(currentGoal.dailyGuide.energyKilocalories)
            return [
                "\(GoalText.monthDay(resumesDay.advanced(by: -1)))まで \(energy)",
                "\(GoalText.monthDay(resumesDay))から \(current)",
            ]
        case .slowerPace:
            return ["今日から \(energy)"]
        }
    }

    public var currentDeadlineText: String { GoalText.monthDay(currentDeadlineDay) }

    public var deadlineText: String { GoalText.monthDay(selected.deadlineDay) }

    public var extensionText: String {
        "\(currentDeadlineDay.distance(to: selected.deadlineDay))日延びます"
    }

    public var targetWeightText: String {
        "\(WeightAmountText.kilograms(currentGoal.targetWeightKilograms)) のまま"
    }

    public var decideTitle: String {
        switch selected.plan {
        case .rest(let rest, _): "今日から\(Self.restTitle(rest))"
        case .slowerPace: "このペースに変える"
        }
    }

    private static func restTitle(_ rest: GoalEaseOptions.Rest) -> String {
        rest.days.isMultiple(of: 7) ? "\(rest.days / 7)週間休む" : "\(rest.days)日休む"
    }
}
