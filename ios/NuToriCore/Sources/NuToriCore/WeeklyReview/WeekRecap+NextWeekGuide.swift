import NuToriAPI

extension WeekRecap {
    public struct NextWeekGuide: Hashable, Sendable {
        public let energyKilocalories: Int
        public let changeKilocalories: Int?
        public let sentence: String

        public init(energyKilocalories: Int, changeKilocalories: Int?, sentence: String) {
            self.energyKilocalories = energyKilocalories
            self.changeKilocalories = changeKilocalories
            self.sentence = sentence
        }

        init?(
            monday: CalendarDay, guideOfWeek: DailyGuide?, records: GoalRecords, meals: [MealCard]
        ) {
            let nextMonday = monday.advanced(by: 7)
            guard let guideOfWeek,
                let review = records.weeklyReviews.first(where: { $0.effectiveDay == nextMonday })
            else { return nil }
            if let aroundRest = NextWeekGuide(
                restAround: nextMonday, records: records)
            {
                self = aroundRest
                return
            }
            switch review.outcome {
            case .deferred(let reason, _):
                let because: String
                switch reason {
                case .withinFirstWeek:
                    because = "使い始めて7日たっていない"
                case .noWeight:
                    because = "この週は体重の記録が無かった"
                case .fewMealRecords:
                    let count = Self.recordedFoodDayCount(
                        in: monday...monday.advanced(by: 6), meals: meals)
                    because =
                        count < WeeklyReview.minimumMealDayCount
                        ? "この週は食事の記録が \(count) 日だった" : "この週は食事の記録が少なかった"
                case .goalRest:
                    because = "休みのあいだの記録では見直さない"
                }
                self.init(
                    energyKilocalories: guideOfWeek.energyKilocalories, changeKilocalories: nil,
                    sentence: "\(because)ので、1日の目安は変えていません。")
            case .reviewed(_, let guideId, let mainReason):
                guard let guide = records.dailyGuides.first(where: { $0.id == guideId }),
                    let goal = records.goals.first(where: { $0.id == guide.goalId }),
                    DailyGuideForDay(
                        on: nextMonday, goals: records.goals, dailyGuides: records.dailyGuides)?
                        .goal.id == goal.id,
                    let reason = DailyGuideChangeReason(
                        mainReason: mainReason, from: guideOfWeek, to: guide, records: records)
                else { return nil }
                let limits = guide.limitHits.map {
                    Self.limitSentence($0, direction: goal.direction)
                }
                self.init(
                    energyKilocalories: guide.energyKilocalories,
                    changeKilocalories: guide.energyKilocalories - guideOfWeek.energyKilocalories,
                    sentence: reason.text + limits.joined())
            }
        }

        private init?(restAround nextMonday: CalendarDay, records: GoalRecords) {
            func guide(on day: CalendarDay) -> DailyGuideForDay? {
                DailyGuideForDay(on: day, goals: records.goals, dailyGuides: records.dailyGuides)
            }
            guard let sunday = guide(on: nextMonday.advanced(by: -1)),
                let monday = guide(on: nextMonday), sunday.goal.id == monday.goal.id,
                let eaten = sunday.amounts?.energyKilocalories,
                let next = monday.amounts?.energyKilocalories
            else { return nil }
            let sentence: String
            if let rest = monday.rest {
                let resumed = monday.dailyGuide.map {
                    "\(GoalText.monthDay(rest.resumesDay))から \(NutritionText.kilocalories($0.energyKilocalories)) に戻ります。"
                }
                sentence = "休み中は、体重を保つ量です。" + (resumed ?? "")
            } else if sunday.rest != nil {
                sentence = "休みが終わったので、休む前の1日の目安に戻りました。"
            } else {
                return nil
            }
            self.init(
                energyKilocalories: next, changeKilocalories: next == eaten ? nil : next - eaten,
                sentence: sentence)
        }

        public var changeText: String {
            changeKilocalories.map(GoalText.signedKilocalories) ?? "そのまま"
        }

        private static func limitSentence(_ hit: DailyGuide.LimitHit, direction: Goal.Direction)
            -> String
        {
            switch hit {
            case .weeklyChange:
                return
                    "1日の目安を1週間に変える幅は \(NutritionText.kilocalories(DailyGuide.weeklyChangeLimitKilocalories)) までです。"
            case .requiredPace:
                let verb =
                    switch direction {
                    case .lose: "減らす"
                    case .gain: "増やす"
                    case .maintain: "戻す"
                    }
                return
                    "1週間に\(verb)量は、体重の \(DailyGuide.requiredPaceLimitPercent(direction))% までにしています。"
            case .minimumEnergy:
                return
                    "1日の目安は \(NutritionText.kilocalories(DailyGuide.minimumEnergyKilocalories)) より下げません。"
            }
        }

        private static func recordedFoodDayCount(
            in days: ClosedRange<CalendarDay>, meals: [MealCard]
        ) -> Int {
            Dictionary(grouping: meals.filter { days.contains($0.meal.day) }, by: \.meal.day)
                .values
                .count { DayFood(meals: $0).figures?.totals[.energyKcal].value != nil }
        }
    }
}
