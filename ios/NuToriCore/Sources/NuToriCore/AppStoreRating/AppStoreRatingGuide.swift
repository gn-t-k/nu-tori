enum AppStoreRatingGuide {
    static let minimumUsedDayCount = 7
    static let minimumMealDayCount = 5

    static func isDue(
        at review: WeeklyReview, firstDay: CalendarDay, mealDays: [CalendarDay]
    ) -> Bool {
        firstDay.distance(to: review.effectiveDay) >= minimumUsedDayCount
            && mealDays.count { $0 < review.effectiveDay } >= minimumMealDayCount
    }
}
