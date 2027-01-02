public enum TwoWeekSummary: Hashable, Sendable {
    case collecting(fullyRecordedDayCount: Int)
    case average(TwoWeekAverage)

    init(
        meals: [MealCard], goals: [Goal], dailyGuides: [DailyGuide],
        missingMealAnswers: [MealSlot: MissingMealQuestion.Answer], today: CalendarDay
    ) {
        let compared = Self.firstComparedDay(before: today)..<today
        let mealsByDay = Dictionary(
            grouping: meals.map { (day: $0.meal.day, card: $0) }.filter {
                compared.contains($0.day)
            }, by: \.day
        ).mapValues { $0.map(\.card) }
        let days = FullyRecordedDays.find(
            in: Self.days(before: today),
            intakes: mealsByDay.compactMap(RecordedEnergyIntake.init),
            missingMealAnswers: missingMealAnswers
        ).compactMap { day in
            mealsByDay[day].flatMap {
                TwoWeekAverage.Day(
                    meals: $0,
                    guide: DailyGuideForDay(on: day, goals: goals, dailyGuides: dailyGuides)?
                        .dailyGuide)
            }
        }
        self =
            days.count < Self.minimumDayCount
            ? .collecting(fullyRecordedDayCount: days.count)
            : .average(TwoWeekAverage(days: days))
    }

    public static let minimumDayCount = 4

    static func firstComparedDay(before today: CalendarDay) -> CalendarDay {
        FullyRecordedDays.firstComparedDay(for: days(before: today).lowerBound)
    }

    private static func days(before today: CalendarDay) -> ClosedRange<CalendarDay> {
        today.advanced(by: -14)...today.advanced(by: -1)
    }
}
