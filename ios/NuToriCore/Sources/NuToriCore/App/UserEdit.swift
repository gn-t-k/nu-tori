public import Foundation

public enum UserEdit: Sendable {
    case saveWeight(WeightEntry.Write)
    case recordCapturedMeal(ComposerDraft, sentAt: Date)
    case recordPickedMeals([MealPhotoOriginal], pickedAt: Date)
    case recordUsualDishMeal(UsualDishSelection, recordedAt: Date)
    case correctMealTime(MealCard, eatenAt: Date)
    case deleteMeal(MealCard, deletedAt: Date)
    case addDish(named: String, to: MealCard)
    case renameDish(Dish, to: String)
    case correctDishQuantity(Dish, to: Double)
    case correctIngredientQuantity(Ingredient, to: Double)
    case enterIngredient(IngredientEntry)
    case estimateIngredient(IngredientEstimateRequest)
    case deleteIngredient(Ingredient)
    case deleteDish(Dish)
    case sendText(TextDraft)
    case resendAsConversation(sentTextId: UUID, deletedMealCount: Int)
    case resendReply(sentTextId: UUID, reason: ClientUsageEvent.ReplyRegenerateReason)
    case setShowsMealFeedback(Bool)
    case setRemembersFromConversation(Bool)
    case setRemembersHealthConditions(Bool)
    case addPersonalNote(String)
    case rewritePersonalNote(PersonalNote, to: String)
    case deletePersonalNote(PersonalNote)
    case answerPersonalNoteQuestion(changeId: UUID, remembers: Bool)
    case undoPersonalNoteChange(changeId: UUID)

    public var aftermath: Aftermath {
        switch self {
        case .saveWeight(let write):
            let replacedRecordId: UUID? =
                switch write {
                case .create: nil
                case .correct(let record): record.id
                }
            return Aftermath(replacing: replacedRecordId, followUp: .weightRecorded, usage: .none)
        case .recordCapturedMeal(let draft, _):
            return Aftermath(
                replacing: nil, followUp: .estimation,
                usage: .mealRecorded(
                    entry: .captured, photoCount: draft.photos.count,
                    captioned: draft.caption != nil),
                requestsNutritionAuthorization: true)
        case .recordPickedMeals(let photos, _):
            return Aftermath(
                replacing: nil, followUp: .estimation,
                usage: .mealRecorded(
                    entry: .picked, photoCount: photos.count, captioned: false),
                requestsNutritionAuthorization: true)
        case .recordUsualDishMeal(let selection, _):
            return Aftermath(
                replacing: nil, followUp: .estimation,
                usage: .written(
                    .usualDishMealRecorded(
                        filtered: selection.filtered,
                        outsideInitiallyShownCount: selection.outsideInitiallyShownCount)),
                requestsNutritionAuthorization: true)
        case .correctMealTime(let card, _):
            return Aftermath(
                replacing: card.meal.id, followUp: .sync, usage: .written(.mealTimeCorrected))
        case .deleteMeal(let card, let deletedAt):
            return Aftermath(
                replacing: card.meal.id, followUp: .sync,
                usage: .written(.mealDeleted(card, at: deletedAt)))
        case .addDish:
            return Aftermath(replacing: nil, followUp: .estimation, usage: .written(.dishAdded))
        case .renameDish(let dish, _):
            return Aftermath(
                replacing: dish.id, followUp: .estimation, usage: .written(.dishCorrected))
        case .correctDishQuantity(let dish, _):
            return Aftermath(replacing: dish.id, followUp: .sync, usage: .written(.dishCorrected))
        case .correctIngredientQuantity(let ingredient, _):
            return Aftermath(
                replacing: ingredient.id, followUp: .sync, usage: .written(.dishCorrected))
        case .enterIngredient(let entry):
            return Aftermath(
                replacing: entry.dish.id, followUp: .sync, usage: .written(.dishCorrected))
        case .estimateIngredient(let request):
            return Aftermath(
                replacing: request.dishId, followUp: .estimation, usage: .written(.dishCorrected))
        case .deleteIngredient(let ingredient):
            return Aftermath(
                replacing: ingredient.id, followUp: .sync, usage: .written(.dishCorrected))
        case .deleteDish(let dish):
            return Aftermath(replacing: dish.id, followUp: .sync, usage: .written(.dishDeleted))
        case .sendText(let draft):
            return Aftermath(replacing: nil, followUp: .replies, usage: .written(draft.sentEvent))
        case .resendAsConversation(let sentTextId, let deletedMealCount):
            return Aftermath(
                replacing: sentTextId, followUp: .replies,
                usage: .written(.resentAsConversation(deletedMealCount: deletedMealCount)))
        case .resendReply(let sentTextId, let reason):
            return Aftermath(
                replacing: sentTextId, followUp: .replies,
                usage: .written(.replyRegenerateTapped(reason)))
        case .setShowsMealFeedback, .setRemembersFromConversation,
            .setRemembersHealthConditions, .addPersonalNote,
            .rewritePersonalNote, .deletePersonalNote, .answerPersonalNoteQuestion,
            .undoPersonalNoteChange:
            return Aftermath(replacing: nil, followUp: .sync, usage: .none)
        }
    }

    public var healthExport: HealthExport {
        switch self {
        case .saveWeight:
            .weightRecord
        case .deleteMeal, .deleteDish, .resendAsConversation:
            .nutrition
        case .recordCapturedMeal, .recordPickedMeals, .recordUsualDishMeal, .correctMealTime,
            .addDish, .renameDish,
            .correctDishQuantity, .correctIngredientQuantity, .enterIngredient,
            .estimateIngredient, .deleteIngredient, .sendText, .resendReply,
            .setShowsMealFeedback, .setRemembersFromConversation,
            .setRemembersHealthConditions, .addPersonalNote,
            .rewritePersonalNote, .deletePersonalNote, .answerPersonalNoteQuestion,
            .undoPersonalNoteChange:
            .none
        }
    }

    public enum HealthExport: Equatable, Sendable {
        case none
        case weightRecord
        case nutrition
    }

    public struct Aftermath: Equatable, Sendable {
        public let replacedRecordId: UUID?
        public let followUp: FollowUp
        public let usage: Usage
        public let requestsNutritionAuthorization: Bool

        init(
            replacing replacedRecordId: UUID?, followUp: FollowUp, usage: Usage,
            requestsNutritionAuthorization: Bool = false
        ) {
            self.replacedRecordId = replacedRecordId
            self.followUp = followUp
            self.usage = usage
            self.requestsNutritionAuthorization = requestsNutritionAuthorization
        }
    }

    public enum FollowUp: Equatable, Sendable {
        case sync
        case weightRecorded
        case estimation
        case replies
    }

    public enum Usage: Equatable, Sendable {
        case none
        case written(ClientUsageEvent)
        case mealRecorded(entry: MealDraft.Entry, photoCount: Int, captioned: Bool)

        func event(recordCount: Int) -> ClientUsageEvent? {
            switch self {
            case .none: nil
            case .written(let event): event
            case .mealRecorded(let entry, let photoCount, let captioned):
                .mealRecorded(
                    entry: entry, photoCount: photoCount, mealCount: recordCount,
                    captioned: captioned)
            }
        }
    }

    public enum Outcome: Equatable, Sendable {
        case unwritten
        case written(recordCount: Int)
    }
}
