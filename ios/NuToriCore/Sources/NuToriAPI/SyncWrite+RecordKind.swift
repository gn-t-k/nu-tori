extension SyncWrite {
    var recordKind: Components.Schemas.RecordKindName {
        switch self {
        case .createWeightRecord, .updateWeightRecord, .sourceDeletedWeightRecord: .weightRecord
        case .updateAccountSettings, .updateMealFeedbackSetting, .updatePersonalNoteReadingSetting,
            .updateHealthConditionNoteSetting, .updateMealReminderSetting,
            .updateWeightReminderSetting:
            .accountSettings
        case .createMeal, .createUsualDishMeal, .updateMeal, .deleteMeal, .retryMealEstimation:
            .meal
        case .createDish, .deleteDish, .updateDish, .estimateDishIngredient: .dish
        case .updateIngredient, .enterIngredient, .deleteIngredient: .ingredient
        case .createNotice, .respondNotice: .notice
        case .createSentText, .resendSentTextAsConversation, .resendSentText,
            .recordPhotoConversationAsMeal:
            .sentText
        case .createPersonalNote, .updatePersonalNote, .deletePersonalNote: .personalNote
        case .answerPersonalNoteQuestion, .undoPersonalNoteChange: .personalNoteReading
        case .undoMealCorrections: .aiUtterance
        case .answerAmountQuestion: .amountQuestion
        case .answerMissingMealQuestion: .missingMealQuestion
        }
    }

    func wire() throws -> Wire {
        guard let wire = RecordKindWireCodings.coding(of: recordKind).writes?.wire(of: self) else {
            throw MissingWireCodingError(kind: recordKind.rawValue)
        }
        return wire
    }

    struct MissingWireCodingError: Error {
        let kind: String
    }
}
