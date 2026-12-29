// 記録が変わらない操作は鳴らさない（DESIGN.md の「触覚」）
public enum HapticMoment: Sendable {
    case recordWritten
    case writeRejected
    case dayScrolled
    case mealEstimated
    case mealEstimationFailed
    case mealHadNoDishes
    case replyArrived
    case replyFailed
    case goalDecided

    public var feedback: HapticFeedback {
        switch self {
        case .recordWritten, .mealEstimated, .replyArrived, .goalDecided: .success
        case .writeRejected, .mealEstimationFailed, .replyFailed: .error
        case .mealHadNoDishes: .warning
        case .dayScrolled: .selection
        }
    }

    public init?(_ edit: UserEdit, outcome: UserEdit.Outcome) {
        guard case .written = outcome else { return nil }
        switch edit {
        case .saveWeight, .recordPhotoMeals, .recordUsualDishMeal,
            .correctMealTime, .deleteMeal, .addDish, .renameDish, .correctDishQuantity,
            .correctIngredientQuantity, .enterIngredient, .estimateIngredient, .deleteIngredient,
            .deleteDish,
            .sendText, .resendAsConversation, .addPersonalNote, .rewritePersonalNote,
            .deletePersonalNote, .answerPersonalNoteQuestion(_, remembers: true),
            .undoPersonalNoteChange, .undoMealCorrections, .answerAmountQuestion,
            .answerMealFeedbackQuestion(.interest):
            self = .recordWritten
        case .resendReply, .retryMealEstimation, .setShowsMealFeedback,
            .setRemembersFromConversation,
            .setRemembersHealthConditions, .setRemindsMeals, .setRemindsWeight,
            .answerMealFeedbackQuestion(.nothing),
            .answerPersonalNoteQuestion(_, remembers: false), .answerMissingMealQuestion:
            return nil
        }
    }
}
