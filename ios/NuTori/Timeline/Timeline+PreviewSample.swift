#if DEBUG
    import NuToriCore

    extension Timeline {
        static func sample(goalRecords: GoalRecords, meals: [MealCard], firstDay: CalendarDay)
            -> Timeline
        {
            Timeline(
                input: Input(
                    goalRecords: goalRecords, rejectedLines: [], meals: meals, notices: [],
                    usualWeighingTime: nil, undelivered: .none, conversation: .none,
                    subscriptionNotices: [], mealFeedbacks: [], personalNoteReadings: [],
                    reminderGuides: [], missingMealQuestions: [], hasAllRecords: true),
                firstDay: firstDay, today: .sampleToday)
        }
    }
#endif
