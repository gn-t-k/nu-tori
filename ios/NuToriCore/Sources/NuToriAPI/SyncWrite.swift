public import Foundation

public enum SyncWrite: Sendable, Equatable {
    case createWeightRecord(writeId: UUID, record: NewWeightRecord)
    case updateWeightRecord(writeId: UUID, correction: WeightRecordCorrection)
    case sourceDeletedWeightRecord(writeId: UUID, weightRecordId: UUID)
    case updateAccountSettings(writeId: UUID, settingsId: UUID, sendsUsageData: Bool)
    case updateMealFeedbackSetting(writeId: UUID, settingsId: UUID, showsMealFeedback: Bool)
    case updatePersonalNoteReadingSetting(
        writeId: UUID, settingsId: UUID, remembersFromConversation: Bool)
    case updateHealthConditionNoteSetting(
        writeId: UUID, settingsId: UUID, remembersHealthConditions: Bool)
    case updateMealReminderSetting(writeId: UUID, settingsId: UUID, remindsMeals: Bool)
    case updateWeightReminderSetting(writeId: UUID, settingsId: UUID, remindsWeight: Bool)
    case createMeal(writeId: UUID, meal: SyncedMeal, sentText: SyncedSentText?)
    case createUsualDishMeal(writeId: UUID, meal: NewUsualDishMeal)
    case updateMeal(writeId: UUID, mealId: UUID, eatenAt: Date)
    case deleteMeal(writeId: UUID, mealId: UUID)
    case retryMealEstimation(writeId: UUID, mealId: UUID)
    case createDish(writeId: UUID, dish: NewDish)
    case deleteDish(writeId: UUID, dishId: UUID)
    case updateDish(writeId: UUID, correction: DishCorrection)
    case updateIngredient(writeId: UUID, ingredientId: UUID, quantity: Double)
    case enterIngredient(writeId: UUID, ingredient: NewIngredient)
    case deleteIngredient(writeId: UUID, ingredientId: UUID)
    case estimateDishIngredient(writeId: UUID, dishId: UUID, name: String, amount: String?)
    case createNotice(writeId: UUID, notice: NewNotice)
    case respondNotice(writeId: UUID, noticeId: UUID, response: SyncedNotice.Response)
    case createSentText(writeId: UUID, sentText: SyncedSentText)
    case resendSentTextAsConversation(writeId: UUID, sentTextId: UUID)
    case resendSentText(writeId: UUID, sentTextId: UUID)
    case recordPhotoConversationAsMeal(writeId: UUID, sentTextId: UUID)
    case createPersonalNote(writeId: UUID, personalNoteId: UUID, body: String)
    case updatePersonalNote(writeId: UUID, personalNoteId: UUID, body: String)
    case deletePersonalNote(writeId: UUID, personalNoteId: UUID)
    case answerPersonalNoteQuestion(
        writeId: UUID, sentTextId: UUID, changeId: UUID, remembers: Bool)
    case undoPersonalNoteChange(writeId: UUID, sentTextId: UUID, changeId: UUID)
    case undoMealCorrections(writeId: UUID, aiUtteranceId: UUID)
    case answerAmountQuestion(writeId: UUID, mealId: UUID, grams: Double)
    case answerMissingMealQuestion(
        writeId: UUID, questionId: UUID, answer: SyncedMissingMealQuestion.Answer?)
}
