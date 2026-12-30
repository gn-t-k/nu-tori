public enum RecordKindName: String, Sendable, CaseIterable, Comparable {
    case accountSettings = "account-settings"
    case aiUtterance = "ai-utterance"
    case amountQuestion = "amount-question"
    case dailyGuide = "daily-guide"
    case dish = "dish"
    case dishEstimationStatus = "dish-estimation-status"
    case expenditureEstimate = "expenditure-estimate"
    case goal = "goal"
    case ingredient = "ingredient"
    case meal = "meal"
    case mealEstimationStatus = "meal-estimation-status"
    case mealFeedback = "meal-feedback"
    case missingMealQuestion = "missing-meal-question"
    case notice = "notice"
    case personalNote = "personal-note"
    case personalNoteReading = "personal-note-reading"
    case sentText = "sent-text"
    case sentTextStatus = "sent-text-status"
    case subscriptionStatus = "subscription-status"
    case usualDishes = "usual-dishes"
    case usualMealTimes = "usual-meal-times"
    case usualWeighingTime = "usual-weighing-time"
    case weeklyReview = "weekly-review"
    case weightRecord = "weight-record"
    case weightTrend = "weight-trend"

    public var serverName: String {
        switch self {
        case .accountSettings: "account_settings"
        case .aiUtterance: "ai_utterance"
        case .amountQuestion: "amount_question"
        case .dailyGuide: "daily_guide"
        case .dish: "dish"
        case .dishEstimationStatus: "dish_estimation_status"
        case .expenditureEstimate: "expenditure_estimate"
        case .goal: "goal"
        case .ingredient: "ingredient"
        case .meal: "meal"
        case .mealEstimationStatus: "meal_estimation_status"
        case .mealFeedback: "meal_feedback"
        case .missingMealQuestion: "missing_meal_question"
        case .notice: "notice"
        case .personalNote: "personal_note"
        case .personalNoteReading: "personal_note_reading"
        case .sentText: "sent_text"
        case .sentTextStatus: "sent_text_status"
        case .subscriptionStatus: "subscription_status"
        case .usualDishes: "usual_dishes"
        case .usualMealTimes: "usual_meal_times"
        case .usualWeighingTime: "usual_weighing_time"
        case .weeklyReview: "weekly_review"
        case .weightRecord: "weight_record"
        case .weightTrend: "weight_trend"
        }
    }

    public var belongsToMealOrConversation: Bool {
        switch self {
        case .aiUtterance, .amountQuestion, .dish, .dishEstimationStatus, .ingredient, .meal,
            .mealEstimationStatus, .mealFeedback, .personalNoteReading, .sentText, .sentTextStatus:
            true
        case .accountSettings, .dailyGuide, .expenditureEstimate, .goal, .missingMealQuestion,
            .notice, .personalNote, .subscriptionStatus, .usualDishes, .usualMealTimes,
            .usualWeighingTime, .weeklyReview, .weightRecord, .weightTrend:
            false
        }
    }

    public static func < (lhs: RecordKindName, rhs: RecordKindName) -> Bool {
        lhs.rawValue < rhs.rawValue
    }
}
