public struct WeeklyReviewCard: Hashable, Sendable {
    public let review: WeeklyReview
    public let days: ClosedRange<CalendarDay>
    public let rings: [Slot]
    public let pace: PaceLine?
    public let otherReviewedWeekCount: Int

    public init(
        review: WeeklyReview, days: ClosedRange<CalendarDay>, rings: [Slot],
        pace: PaceLine?, otherReviewedWeekCount: Int
    ) {
        self.review = review
        self.days = days
        self.rings = rings
        self.pace = pace
        self.otherReviewedWeekCount = otherReviewedWeekCount
    }

    public var daysText: String {
        GoalText.dayRange(days.lowerBound, days.upperBound)
    }

    public var paceText: String? {
        pace?.text
    }

    public var deferralText: String? {
        switch review.outcome {
        case .deferred: "1日の目安はそのままです。"
        case .reviewed: nil
        }
    }

    public var batchText: String? {
        otherReviewedWeekCount > 0
            ? "ほかに \(otherReviewedWeekCount) 週を見直しました。" : nil
    }

    public enum Slot: Hashable, Sendable {
        case beforeFirstDay(CalendarDay)
        case ring(CalendarDay, DayRing)

        public var day: CalendarDay {
            switch self {
            case .beforeFirstDay(let day), .ring(let day, _): day
            }
        }
    }

    public enum PaceLine: Hashable, Sendable {
        case onTrack(actualTenthsOfKilogramPerWeek: Int)
        case behind(shortfallTenthsOfKilogram: Int)
        case inconclusive(weightRecordDayCount: Int)
        case pending(isAfterRest: Bool)
        case maintenance(isWithinBand: Bool)
        case achieved(achievedDay: CalendarDay, targetKilograms: Double)
        case reachedEarlier(canChooseNextGoal: Bool)
        case deadlinePassed(deadlineDay: CalendarDay)

        init?(
            goal: Goal, sunday: CalendarDay, weightTrend: WeightTrend?,
            weightRecordDays: [CalendarDay]
        ) {
            let achievedDay = goal.achievement?.achievedDay
            switch Pace(
                judgedDay: sunday, goal: goal, achievedDay: achievedDay,
                weightTrend: weightTrend, weightRecordDays: weightRecordDays)
            {
            case nil: return nil
            case .onTrack(let actual, _)?: self = .onTrack(actualTenthsOfKilogramPerWeek: actual)
            case .behind(let shortfall, _, _)?:
                self = .behind(shortfallTenthsOfKilogram: shortfall)
            case .inconclusive(let count)?: self = .inconclusive(weightRecordDayCount: count)
            case .pending?:
                self = .pending(isAfterRest: goal.lastRest(startedOnOrBefore: sunday) != nil)
            case .maintenance(let isWithinBand)?: self = .maintenance(isWithinBand: isWithinBand)
            case .unavailable?:
                if let achievedDay, achievedDay < sunday.startOfWeek {
                    self = .reachedEarlier(canChooseNextGoal: goal.closure == nil)
                } else if let achievedDay, achievedDay <= sunday {
                    self = .achieved(
                        achievedDay: achievedDay, targetKilograms: goal.targetWeightKilograms)
                } else if let deadlineDay = goal.direction.weightChange?.deadlineDay {
                    self = .deadlinePassed(deadlineDay: deadlineDay)
                } else {
                    return nil
                }
            }
        }

        public var text: String {
            switch self {
            case .onTrack(let actual):
                "間に合うペース・\(GoalText.signedKilograms(tenths: actual))／週"
            case .behind(let shortfall):
                "このままだと期限に \(GoalText.kilograms(tenths: shortfall)) 届きません"
            case .inconclusive(let count):
                "体重の記録が \(count) 日で、間に合うかはまだわかりません"
            case .pending(let isAfterRest):
                "間に合うかは、\(isAfterRest ? "休みが終わって" : "目標を立てて") 14 日たつと出ます"
            case .maintenance(let isWithinBand):
                isWithinBand ? "保てています" : "保てていません"
            case .achieved(let day, let kilograms):
                "\(GoalText.monthDay(day))に \(WeightAmountText.kilograms(kilograms)) を達成しました"
            case .reachedEarlier(let canChooseNextGoal):
                canChooseNextGoal ? "目標に届いています・次の目標を選べます" : "目標に届いています"
            case .deadlinePassed(let day):
                "\(GoalText.monthDay(day))が期限でした"
            }
        }
    }
}
