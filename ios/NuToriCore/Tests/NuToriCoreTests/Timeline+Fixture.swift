import NuToriCore

extension Timeline {
    static func fixture(
        goalRecords: GoalRecords = .fixture(), rejectedLines: [RejectedLine] = [],
        meals: [MealCard] = [], notices: [Notice] = [],
        usualWeighingTime: UsualWeighingTime? = nil, undelivered: UndeliveredRecords = .none,
        conversation: Conversation = .none, subscriptionNotices: [SubscriptionNotice] = [],
        mealFeedbacks: [MealFeedbackItem] = [],
        missingMealQuestions: [MissingMealQuestion] = [],
        firstDay: CalendarDay, today: CalendarDay
    ) -> Timeline {
        Timeline(
            input: Input(
                goalRecords: goalRecords, rejectedLines: rejectedLines, meals: meals,
                notices: notices, usualWeighingTime: usualWeighingTime, undelivered: undelivered,
                conversation: conversation, subscriptionNotices: subscriptionNotices,
                mealFeedbacks: mealFeedbacks, personalNoteReadings: [], reminderGuides: [],
                missingMealQuestions: missingMealQuestions, hasAllRecords: true),
            firstDay: firstDay, today: today)
    }
}
