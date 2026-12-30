import Foundation

extension Timeline {
    struct WeeklyReviewItems {
        let card: WeeklyReviewCard
        let changeNotice: DailyGuideChangeNotice?
        let missingMealQuestion: MissingMealQuestion?
        let day: CalendarDay
        var asksForRating = false
    }

    static func weeklyReviewItems(
        input: Input, firstDay: CalendarDay, mealDays: [CalendarDay],
        ring: (CalendarDay) -> DayRing
    ) -> [WeeklyReviewItems] {
        let weightRecordDays = input.goalRecords.weightRecords.map(\.day)
        var items = Dictionary(grouping: input.goalRecords.weeklyReviews, by: \.reviewedAt).values
            .compactMap { reviews -> WeeklyReviewItems? in
                let batch = reviews.sorted { $0.effectiveDay < $1.effectiveDay }
                guard let latest = batch.last else { return nil }
                let monday = latest.effectiveDay.advanced(by: -7)
                let sunday = latest.effectiveDay.advanced(by: -1)
                guard
                    let goal = DailyGuideForDay(
                        on: sunday, goals: input.goalRecords.goals,
                        dailyGuides: input.goalRecords.dailyGuides)?.goal
                else { return nil }
                let card = WeeklyReviewCard(
                    review: latest,
                    days: max(monday, goal.startedDay)...sunday,
                    rings: (0..<7).map { offset in
                        let day = monday.advanced(by: offset)
                        return day < firstDay ? .beforeFirstDay(day) : .ring(day, ring(day))
                    },
                    pace: WeeklyReviewCard.PaceLine(
                        goal: goal, sunday: sunday, weightTrend: input.goalRecords.weightTrend,
                        weightRecordDays: weightRecordDays),
                    otherReviewedWeekCount: batch.count - 1)
                return WeeklyReviewItems(
                    card: card,
                    changeNotice: changeNotice(batch: batch, records: input.goalRecords),
                    missingMealQuestion: input.missingMealQuestions.first {
                        $0.askedDay == latest.effectiveDay
                    },
                    day: max(
                        CalendarDay(containing: latest.reviewedAt, in: latest.timeZone), firstDay))
            }
            .sorted { $0.card.review.effectiveDay < $1.card.review.effectiveDay }
        if input.hasAllRecords,
            let index = items.firstIndex(where: {
                AppStoreRatingGuide.isDue(
                    at: $0.card.review, firstDay: firstDay, mealDays: mealDays)
            })
        {
            items[index].asksForRating = true
        }
        return items
    }

    private static func changeNotice(batch: [WeeklyReview], records: GoalRecords)
        -> DailyGuideChangeNotice?
    {
        let reviewedWeeks = batch.compactMap {
            review -> (guideId: UUID, mainReason: WeeklyReview.MainReason)? in
            switch review.outcome {
            case .reviewed(_, let guideId, let mainReason): (guideId, mainReason)
            case .deferred: nil
            }
        }
        guard let first = batch.first, let latest = batch.last,
            let reviewed = reviewedWeeks.last,
            let guide = records.dailyGuides.first(where: { $0.id == reviewed.guideId }),
            let goal = records.goals.first(where: { $0.id == guide.goalId }),
            goal.closure.map({ $0.endedDay > guide.effectiveDay }) ?? true,
            let previousGuide = DailyGuideForDay(
                on: first.effectiveDay.advanced(by: -1), goals: records.goals,
                dailyGuides: records.dailyGuides)?.dailyGuide,
            let reason = DailyGuideChangeReason(
                mainReason: reviewed.mainReason, from: previousGuide, to: guide, records: records)
        else { return nil }
        return DailyGuideChangeNotice(
            review: latest, dailyGuide: guide,
            changeKilocalories: guide.energyKilocalories - previousGuide.energyKilocalories,
            reason: reason)
    }
}
