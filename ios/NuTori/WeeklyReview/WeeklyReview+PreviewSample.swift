#if DEBUG
    import Foundation
    import NuToriCore

    extension WeeklyReview {
        static let sampleReviewed = WeeklyReview(
            id: sampleId, effectiveDay: sampleMonday, reviewedAt: sampleReviewedAt,
            timeZone: sampleTimeZone,
            outcome: .reviewed(
                expenditureEstimateId: ExpenditureEstimate.sampleReviewed.id,
                dailyGuideId: DailyGuide.sampleReviewed.id, mainReason: .expenditureChange))

        static let sampleDeferred = WeeklyReview(
            id: sampleId, effectiveDay: sampleMonday, reviewedAt: sampleReviewedAt,
            timeZone: sampleTimeZone,
            outcome: .deferred(reason: .fewMealRecords, goalId: Goal.sampleWeeklyReviewed.id))

        static let sampleMonday = CalendarDay(year: 2026, month: 9, day: 21)

        static let sampleReviewedAt: Date = {
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = sampleTimeZone
            return calendar.date(
                from: DateComponents(year: 2026, month: 9, day: 24, hour: 6, minute: 10))!
        }()

        private static let sampleId = UUID(uuidString: "6F1C2A40-0000-4000-8000-0000000000F1")!

        private static let sampleTimeZone = TimeZone(identifier: "Asia/Tokyo")!
    }
#endif
