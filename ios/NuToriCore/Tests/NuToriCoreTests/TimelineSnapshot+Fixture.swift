import Foundation
import NuToriCore
import Testing

extension TimelineSnapshot {
    static func fixture(
        weightRecords: [WeightRecord] = [], meals: [MealCard] = [],
        usualDishes: UsualDishes? = nil, notices: [Notice] = [], goals: [Goal] = [],
        dailyGuides: [DailyGuide] = [], weeklyReviews: [WeeklyReview] = [],
        mealFeedbacks: [MealFeedback] = [],
        showsMealFeedback: Bool? = nil, amountQuestions: [AmountQuestion] = [],
        subscriptionStatus: SubscriptionStatus? = nil,
        conversation: Timeline.Conversation = .none,
        personalNoteReadings: [PersonalNoteReading] = [], personalNotes: [PersonalNote] = [],
        remembering: RememberingSetting = RememberingSetting(nil),
        reminderGuides: [ReminderGuide] = [],
        missingMealQuestions: [MissingMealQuestion] = [],
        initialPull: InitialPull = .completed(
            startedDay: CalendarDay(year: 2026, month: 10, day: 1)),
        now: String = "2026-11-02T12:00:00+09:00"
    ) throws -> TimelineSnapshot {
        TimelineSnapshot(
            weightRecords: weightRecords, weightTrend: nil, initialPull: initialPull,
            rejectedLines: [], meals: meals, usualDishes: usualDishes, notices: notices,
            usualWeighingTime: nil,
            goals: goals,
            dailyGuides: dailyGuides, weeklyReviews: weeklyReviews, expenditureEstimates: [],
            subscriptionStatus: subscriptionStatus, undelivered: .none, conversation: conversation,
            mealFeedbacks: mealFeedbacks, showsMealFeedback: showsMealFeedback,
            amountQuestions: amountQuestions, missingMealQuestions: missingMealQuestions,
            personalNoteReadings: personalNoteReadings, personalNotes: personalNotes,
            remembering: remembering, reminderGuides: reminderGuides,
            today: fixtureToday, now: try Date(now, strategy: .iso8601),
            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")))
    }

    static let fixtureToday = CalendarDay(year: 2026, month: 11, day: 2)
}
