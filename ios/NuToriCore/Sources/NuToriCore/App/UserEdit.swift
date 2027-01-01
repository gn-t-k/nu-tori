public import Foundation

public enum UserEdit: Sendable {
    case saveWeight(WeightEntry.Write)
    case recordPhotoMeals(ComposerDraft, sentAt: Date)
    case recordUsualDishMeal(UsualDishSelection, recordedAt: Date)
    case correctMealTime(MealCard, eatenAt: Date)
    case deleteMeal(MealCard, deletedAt: Date)
    case retryMealEstimation(MealCard)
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
    case recordPhotoConversationAsMeal(sentTextId: UUID)
    case resendReply(sentTextId: UUID, reason: ClientUsageEvent.ReplyRegenerateReason)
    case answerMealFeedbackQuestion(MealFeedbackAnswer)
    case setShowsMealFeedback(Bool)
    case setRemindsMeals(Bool)
    case setRemindsWeight(Bool)
    case setRemembersFromConversation(Bool)
    case setRemembersHealthConditions(Bool)
    case addPersonalNote(String)
    case rewritePersonalNote(PersonalNote, to: String)
    case deletePersonalNote(PersonalNote)
    case answerPersonalNoteQuestion(changeId: UUID, remembers: Bool)
    case undoPersonalNoteChange(changeId: UUID)
    case undoMealCorrections(aiUtteranceId: UUID)
    case answerAmountQuestion(AmountQuestion, grams: Double)
    case answerMissingMealQuestion(MissingMealQuestion, MissingMealQuestion.Answer?)

    public func aftermath(in timeZone: TimeZone) -> Aftermath {
        switch self {
        case .saveWeight(let write):
            let replacedRecordId: UUID? =
                switch write {
                case .create: nil
                case .correct(let record): record.id
                }
            return Aftermath(
                changesRecords: true, replacing: replacedRecordId, followUp: .weightRecorded,
                usage: .none, healthExport: .weightRecord)
        case .recordPhotoMeals(let draft, let sentAt):
            let firstMeal = MealDraft.meals(
                from: draft.photos, sentAt: sentAt, deviceTimeZone: timeZone
            ).first
            return Aftermath(
                changesRecords: true, replacing: nil, followUp: .estimation,
                usage: firstMeal.map {
                    .mealRecorded(
                        entry: $0.entry, photoCount: draft.photos.count,
                        captioned: draft.caption != nil)
                } ?? Usage.none,
                healthExport: .none, recordsMeal: true)
        case .recordUsualDishMeal(let selection, _):
            return Aftermath(
                changesRecords: true, replacing: nil, followUp: .estimation,
                usage: .written(
                    selection.repeated.isEmpty
                        ? .usualDishMealRecorded(
                            filtered: selection.filtered,
                            outsideInitiallyShownCount: selection.outsideInitiallyShownCount)
                        : .mealRepeated),
                healthExport: .none, recordsMeal: true)
        case .correctMealTime(let card, _):
            return Aftermath(
                changesRecords: true, replacing: card.meal.id, followUp: .sync,
                usage: .written(.mealTimeCorrected), healthExport: .none)
        case .deleteMeal(let card, let deletedAt):
            return Aftermath(
                changesRecords: true, replacing: card.meal.id, followUp: .sync,
                usage: .written(.mealDeleted(card, at: deletedAt)), healthExport: .nutrition)
        case .retryMealEstimation:
            return Aftermath(
                changesRecords: false, replacing: nil, followUp: .estimation, usage: .none,
                healthExport: .none)
        case .addDish:
            return Aftermath(
                changesRecords: true, replacing: nil, followUp: .estimation,
                usage: .written(.dishAdded), healthExport: .none)
        case .renameDish(let dish, _):
            return Aftermath(
                changesRecords: true, replacing: dish.id, followUp: .estimation,
                usage: .written(.dishCorrected), healthExport: .none)
        case .correctDishQuantity(let dish, _):
            return Aftermath(
                changesRecords: true, replacing: dish.id, followUp: .sync,
                usage: .written(.dishCorrected), healthExport: .none)
        case .correctIngredientQuantity(let ingredient, _):
            return Aftermath(
                changesRecords: true, replacing: ingredient.id, followUp: .sync,
                usage: .written(.dishCorrected), healthExport: .none)
        case .answerAmountQuestion(let question, _):
            return Aftermath(
                changesRecords: true, replacing: question.ingredientId, followUp: .sync,
                usage: .none, healthExport: .none)
        case .enterIngredient(let entry):
            return Aftermath(
                changesRecords: true, replacing: entry.dish.id, followUp: .sync,
                usage: .written(.dishCorrected), healthExport: .none)
        case .estimateIngredient(let request):
            return Aftermath(
                changesRecords: true, replacing: request.dishId, followUp: .estimation,
                usage: .written(.dishCorrected), healthExport: .none)
        case .deleteIngredient(let ingredient):
            return Aftermath(
                changesRecords: true, replacing: ingredient.id, followUp: .sync,
                usage: .written(.dishCorrected), healthExport: .none)
        case .deleteDish(let dish):
            return Aftermath(
                changesRecords: true, replacing: dish.id, followUp: .sync,
                usage: .written(.dishDeleted), healthExport: .nutrition)
        case .sendText(let draft):
            return Aftermath(
                changesRecords: true, replacing: nil, followUp: .replies,
                usage: .written(draft.sentEvent), healthExport: .none)
        case .resendAsConversation(let sentTextId, let deletedMealCount):
            return Aftermath(
                changesRecords: true, replacing: sentTextId, followUp: .replies,
                usage: .written(.resentAsConversation(deletedMealCount: deletedMealCount)),
                healthExport: .nutrition)
        case .recordPhotoConversationAsMeal(let sentTextId):
            return Aftermath(
                changesRecords: true, replacing: sentTextId, followUp: .estimation, usage: .none,
                healthExport: .none)
        case .resendReply(let sentTextId, let reason):
            return Aftermath(
                changesRecords: false, replacing: sentTextId, followUp: .replies,
                usage: .written(.replyRegenerateTapped(reason)), healthExport: .none)
        case .addPersonalNote, .rewritePersonalNote, .deletePersonalNote,
            .answerPersonalNoteQuestion(_, remembers: true), .undoPersonalNoteChange,
            .answerMealFeedbackQuestion(.interest), .undoMealCorrections:
            return Aftermath(
                changesRecords: true, replacing: nil, followUp: .sync, usage: .none,
                healthExport: .none)
        case .setShowsMealFeedback, .setRemindsMeals, .setRemindsWeight,
            .setRemembersFromConversation, .setRemembersHealthConditions,
            .answerPersonalNoteQuestion(_, remembers: false),
            .answerMealFeedbackQuestion(.nothing), .answerMissingMealQuestion:
            return Aftermath(
                changesRecords: false, replacing: nil, followUp: .sync, usage: .none,
                healthExport: .none)
        }
    }

    var changesRecords: Bool { aftermath(in: .gmt).changesRecords }

    public var healthExport: HealthExport { aftermath(in: .gmt).healthExport }

    public enum HealthExport: Equatable, Sendable {
        case none
        case weightRecord
        case nutrition
    }

    public struct Aftermath: Equatable, Sendable {
        public let changesRecords: Bool
        public let replacedRecordId: UUID?
        public let followUp: FollowUp
        public let usage: Usage
        public let healthExport: HealthExport
        public let recordsMeal: Bool

        init(
            changesRecords: Bool, replacing replacedRecordId: UUID?, followUp: FollowUp,
            usage: Usage, healthExport: HealthExport, recordsMeal: Bool = false
        ) {
            self.changesRecords = changesRecords
            self.replacedRecordId = replacedRecordId
            self.followUp = followUp
            self.usage = usage
            self.healthExport = healthExport
            self.recordsMeal = recordsMeal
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
