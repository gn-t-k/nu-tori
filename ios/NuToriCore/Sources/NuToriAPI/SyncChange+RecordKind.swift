extension SyncChange {
    public var serverKindName: String? {
        recordKind?.rawValue
    }

    var recordKind: Components.Schemas.RecordKindName? {
        switch self {
        case .weightRecord, .weightRecordDeletion: .weightRecord
        case .accountSettings: .accountSettings
        case .aiUtterance: .aiUtterance
        case .amountQuestion, .amountQuestionDeletion: .amountQuestion
        case .dailyGuide: .dailyGuide
        case .dish, .dishDeletion: .dish
        case .dishEstimationStatus, .dishEstimationStatusDeletion: .dishEstimationStatus
        case .expenditureEstimate: .expenditureEstimate
        case .goal: .goal
        case .ingredient, .ingredientDeletion: .ingredient
        case .meal, .mealDeletion: .meal
        case .mealEstimationStatus, .mealEstimationStatusDeletion: .mealEstimationStatus
        case .mealFeedback, .mealFeedbackDeletion: .mealFeedback
        case .missingMealQuestion: .missingMealQuestion
        case .notice, .noticeRemoval: .notice
        case .personalNote, .personalNoteDeletion: .personalNote
        case .personalNoteReading: .personalNoteReading
        case .sentText, .sentTextRemoval: .sentText
        case .sentTextStatus: .sentTextStatus
        case .subscriptionStatus: .subscriptionStatus
        case .usualDishes, .usualDishesAbsence: .usualDishes
        case .usualMealTimes, .usualMealTimesAbsence: .usualMealTimes
        case .usualWeighingTime: .usualWeighingTime
        case .weeklyReview: .weeklyReview
        case .weightTrend, .weightTrendAbsence: .weightTrend
        case .unknown: nil
        }
    }
}
