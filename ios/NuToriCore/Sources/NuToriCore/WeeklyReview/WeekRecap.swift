public struct WeekRecap: Hashable, Sendable {
    public let monday: CalendarDay
    public let goal: Goal
    public let weekNumber: Int
    public let isInProgress: Bool
    public let days: [Day]
    public let dailyGuide: DailyGuide?
    public let averageFood: AverageFood?
    public let weight: Weight
    public let topLine: TopLine?
    public let nextWeekGuide: NextWeekGuide?
    public private(set) var previousMonday: CalendarDay?
    public let nextMonday: CalendarDay?
    public let weeksAgo: Int

    func offeringPrevious(if isComplete: (CalendarDay) -> Bool) -> WeekRecap {
        var recap = self
        recap.previousMonday = previousMonday.flatMap { isComplete($0) ? $0 : nil }
        return recap
    }

    public init?(
        weekOf day: CalendarDay, today: CalendarDay, records: GoalRecords, meals: [MealCard]
    ) {
        let monday = day.startOfWeek
        let sunday = monday.advanced(by: 6)
        guard
            let guideOfWeek = DailyGuideForDay(
                on: sunday, goals: records.goals, dailyGuides: records.dailyGuides)
        else { return nil }
        let goal = guideOfWeek.goal
        self.monday = monday
        self.goal = goal
        dailyGuide = guideOfWeek.dailyGuide
        weekNumber = goal.startedDay.startOfWeek.distance(to: monday) / 7 + 1
        isInProgress = today <= sunday
        weeksAgo = monday.distance(to: today.startOfWeek) / 7
        previousMonday =
            DailyGuideForDay(
                on: monday.advanced(by: -1), goals: records.goals, dailyGuides: records.dailyGuides
            )
            .map { _ in monday.advanced(by: -7) }
        nextMonday =
            !isInProgress
                && DailyGuideForDay(
                    on: sunday.advanced(by: 7), goals: records.goals,
                    dailyGuides: records.dailyGuides) != nil
            ? monday.advanced(by: 7) : nil
        let mealsByDay = Dictionary(grouping: meals, by: \.meal.day)
        let weightsByDay = Dictionary(
            RepresentativeWeight.daily(of: records.weightRecords).map {
                ($0.day, $0.record.kilograms)
            },
            uniquingKeysWith: { first, _ in first })
        let firstShownDay = max(monday, goal.startedDay)
        let lastShownDay = max(firstShownDay, min(sunday, today))
        days = (firstShownDay...lastShownDay).map {
            Day(
                day: $0, food: DayFood(meals: mealsByDay[$0] ?? []),
                weightKilograms: weightsByDay[$0])
        }
        averageFood = AverageFood(days: days)
        weight = Weight(
            goal: goal, shownDays: firstShownDay...lastShownDay, days: days, records: records)
        topLine = TopLine(goal: goal, judgedDay: min(sunday, today), records: records)
        nextWeekGuide =
            isInProgress
            ? nil
            : NextWeekGuide(
                monday: monday, guideOfWeek: guideOfWeek.dailyGuide, records: records, meals: meals)
    }

    public var title: String {
        let range = GoalText.dayRange(max(monday, goal.startedDay), monday.advanced(by: 6))
        return isInProgress ? "\(range)（途中）" : range
    }

    public var weightScreenDay: CalendarDay {
        days.last?.day ?? monday
    }

    public var weekLabel: String {
        "\(GoalText.directionName(goal.direction))の\(weekNumber)週目"
    }

    public struct Day: Hashable, Sendable {
        public let day: CalendarDay
        public let food: DayFood
        public let weightKilograms: Double?

        public init(day: CalendarDay, food: DayFood, weightKilograms: Double?) {
            self.day = day
            self.food = food
            self.weightKilograms = weightKilograms
        }
    }

    public struct AverageFood: Hashable, Sendable {
        public let energyKilocalories: Int
        public let proteinGrams: Int
        public let fatGrams: Int
        public let carbohydrateGrams: Int
        public let recordedDayCount: Int
        public let dayCount: Int

        init?(days: [Day]) {
            let totals = days.compactMap { $0.food.figures?.totals }.filter {
                $0[.energyKcal].value != nil
            }
            guard !totals.isEmpty else { return nil }
            func average(_ nutrient: Nutrient) -> Int {
                let sum = totals.reduce(0) { $0 + ($1[nutrient].value ?? 0) }
                return Int((sum / Double(totals.count)).rounded())
            }
            energyKilocalories = average(.energyKcal)
            proteinGrams = average(.proteinG)
            fatGrams = average(.fatG)
            carbohydrateGrams = average(.carbohydrateG)
            recordedDayCount = totals.count
            dayCount = days.count
        }

        public var label: String {
            recordedDayCount == dayCount ? "平均" : "記録した \(recordedDayCount) 日の平均"
        }
    }
}
