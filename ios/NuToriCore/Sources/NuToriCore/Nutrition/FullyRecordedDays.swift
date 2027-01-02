public enum FullyRecordedDays {
    public static func find(
        in range: ClosedRange<CalendarDay>, intakes: [RecordedEnergyIntake],
        missingMealAnswers: [MealSlot: MissingMealQuestion.Answer]
    ) -> [CalendarDay] {
        stride(
            from: range.lowerBound.firstMondayAfter, through: range.upperBound.firstMondayAfter,
            by: 7
        )
        .flatMap { find(inWeekBefore: $0, intakes: intakes, answers: missingMealAnswers) }
        .filter(range.contains)
    }

    static func firstComparedDay(for firstDay: CalendarDay) -> CalendarDay {
        firstDay.firstMondayAfter.advanced(by: -FullyRecordedDaysRules.comparedDaysBefore)
    }

    private static func find(
        inWeekBefore monday: CalendarDay, intakes: [RecordedEnergyIntake],
        answers: [MealSlot: MissingMealQuestion.Answer]
    ) -> [CalendarDay] {
        let window = monday.advanced(by: -FullyRecordedDaysRules.comparedDaysBefore)..<monday
        let recorded = intakes.filter { window.contains($0.day) }
        let skippedSlots = MealSlot.allCases.filter { answers[$0] == .skipped }
        let forgottenSlots = MealSlot.allCases.filter { answers[$0] == .forgotten }
        let compared = recorded.map { $0.omitting(skippedSlots) }
        let isMissingUsualMeal = usualMealCheck(compared)
        let isPartial = partialDayCheck(compared)
        return zip(recorded, compared)
            .filter { day, comparedDay in
                day.day >= monday.advanced(by: -7)
                    && !isMissingUsualMeal(comparedDay) && !isPartial(comparedDay)
                    && forgottenSlots.allSatisfy { day.kilocaloriesBySlot[$0] != nil }
            }
            .map(\.0.day)
    }

    private static func partialDayCheck(
        _ days: [RecordedEnergyIntake]
    ) -> (RecordedEnergyIntake) -> Bool {
        guard days.count >= FullyRecordedDaysRules.minimumDaysToExclude else {
            return { _ in false }
        }
        let threshold = median(days.map(\.kilocalories)) / 2
        return { $0.kilocalories < threshold }
    }

    private static func usualMealCheck(
        _ days: [RecordedEnergyIntake]
    ) -> (RecordedEnergyIntake) -> Bool {
        guard days.count >= FullyRecordedDaysRules.minimumDaysToExclude else {
            return { _ in false }
        }
        let usualMeals = MealSlot.allCases.compactMap {
            slot -> (slot: MealSlot, kilocalories: Double)? in
            let recorded = days.compactMap { $0.kilocaloriesBySlot[slot] }
            guard recorded.count >= FullyRecordedDaysRules.minimumDaysToLearn,
                recorded.count * 3 >= days.count
            else { return nil }
            return (slot, median(recorded))
        }
        let daysWithAllUsualMeals = days.filter { day in
            usualMeals.allSatisfy { day.kilocaloriesBySlot[$0.slot] != nil }
        }
        let usualDay =
            daysWithAllUsualMeals.count < FullyRecordedDaysRules.minimumDaysToLearn
            ? usualMeals.reduce(0) { $0 + $1.kilocalories }
            : median(daysWithAllUsualMeals.map(\.kilocalories))
        return { day in
            let missing = usualMeals.filter { day.kilocaloriesBySlot[$0.slot] == nil }
            return !missing.isEmpty
                && day.kilocalories < usualDay - missing.reduce(0) { $0 + $1.kilocalories } / 2
        }
    }

    private static func median(_ values: [Double]) -> Double {
        let sorted = values.sorted()
        return (sorted[(sorted.count - 1) / 2] + sorted[sorted.count / 2]) / 2
    }
}
