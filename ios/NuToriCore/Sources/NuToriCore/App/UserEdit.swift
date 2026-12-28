public import Foundation
public import NuToriAPI

public enum UserEdit: Sendable {
    case saveWeight(WeightEntry.Write)
    case recordPhotoMeals(ComposerDraft, sentAt: Date)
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
    case applyMealCorrections([MealCorrection])
    case sendText(TextDraft)
    case resendAsConversation(sentTextId: UUID, deletedMealCount: Int)
    case resendReply(sentTextId: UUID, reason: ClientUsageEvent.ReplyRegenerateReason)
    case answerMealFeedbackQuestion(MealFeedbackAnswer)
    case setShowsMealFeedback(Bool)
    case setRemembersFromConversation(Bool)
    case setRemembersHealthConditions(Bool)
    case addPersonalNote(String)
    case rewritePersonalNote(PersonalNote, to: String)
    case deletePersonalNote(PersonalNote)
    case answerPersonalNoteQuestion(changeId: UUID, remembers: Bool)
    case undoPersonalNoteChange(changeId: UUID)

    public func aftermath(in timeZone: TimeZone) -> Aftermath {
        switch self {
        case .saveWeight(let write):
            let replacedRecordId: UUID? =
                switch write {
                case .create: nil
                case .correct(let record): record.id
                }
            return Aftermath(replacing: replacedRecordId, followUp: .weightRecorded, usage: .none)
        case .recordPhotoMeals(let draft, let sentAt):
            let firstMeal = MealDraft.meals(
                from: draft.photos, sentAt: sentAt, deviceTimeZone: timeZone
            ).first
            return Aftermath(
                replacing: nil, followUp: .estimation,
                usage: firstMeal.map {
                    .mealRecorded(
                        entry: $0.entry, photoCount: draft.photos.count,
                        captioned: draft.caption != nil)
                } ?? Usage.none,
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
        case .applyMealCorrections(let corrections):
            return Aftermath(
                replacingEvery: corrections.map(\.recordId),
                followUp: corrections.contains(where: \.renamesDish) ? .estimation : .sync,
                usage: .written(
                    corrections.allSatisfy(\.deletesDish) ? .dishDeleted : .dishCorrected))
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
        case .answerMealFeedbackQuestion, .setShowsMealFeedback, .setRemembersFromConversation,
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
        case .applyMealCorrections(let corrections):
            corrections.contains(where: \.deletesDish) ? .nutrition : .none
        case .recordPhotoMeals, .recordUsualDishMeal, .correctMealTime,
            .addDish, .renameDish,
            .correctDishQuantity, .correctIngredientQuantity, .enterIngredient,
            .estimateIngredient, .deleteIngredient, .sendText, .resendReply,
            .answerMealFeedbackQuestion, .setShowsMealFeedback, .setRemembersFromConversation,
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
        public let replacedRecordIds: [UUID]
        public let followUp: FollowUp
        public let usage: Usage
        public let requestsNutritionAuthorization: Bool

        init(
            replacing replacedRecordId: UUID?, followUp: FollowUp, usage: Usage,
            requestsNutritionAuthorization: Bool = false
        ) {
            self.init(
                replacingEvery: [replacedRecordId].compactMap(\.self), followUp: followUp,
                usage: usage, requestsNutritionAuthorization: requestsNutritionAuthorization)
        }

        init(
            replacingEvery replacedRecordIds: [UUID], followUp: FollowUp, usage: Usage,
            requestsNutritionAuthorization: Bool = false
        ) {
            self.replacedRecordIds = replacedRecordIds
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

extension MealCorrection {
    fileprivate var recordId: UUID {
        switch self {
        case .dishQuantity(let dishId, _, _), .dishName(let dishId, _, _),
            .dishDeletion(let dishId, _):
            dishId
        case .ingredientQuantity(let ingredientId, _, _), .ingredientDeletion(let ingredientId, _):
            ingredientId
        }
    }

    fileprivate var renamesDish: Bool {
        if case .dishName = self { true } else { false }
    }

    fileprivate var deletesDish: Bool {
        if case .dishDeletion = self { true } else { false }
    }
}
