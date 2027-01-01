import Foundation
import NuToriAPI

struct UserEditWriter {
    let store: any SyncBox & RecordCacheReading
    let accountId: String
    let timeZone: @Sendable () -> TimeZone
    let now: @Sendable () -> Date
    let errorReporting: any ErrorReportingSession
    let mealPhotos: MealPhotos

    enum Written {
        case unwritten
        case written(recordCount: Int)
        case weightSaved(WeightRecord)

        var outcome: UserEdit.Outcome {
            switch self {
            case .unwritten: .unwritten
            case .written(let recordCount): .written(recordCount: recordCount)
            case .weightSaved: .written(recordCount: 1)
            }
        }
    }

    func write(_ edit: UserEdit, in timeZone: TimeZone) async throws -> Written {
        switch edit {
        case .saveWeight(let write):
            return try await saveWeight(write)
        case .recordPhotoMeals(let draft, let sentAt):
            return try await recordPhotoMeals(draft, sentAt: sentAt, in: timeZone)
        case .recordUsualDishMeal(let selection, let recordedAt):
            return try await recordUsualDishMeal(selection, recordedAt: recordedAt, in: timeZone)
        case .correctMealTime(let card, let eatenAt):
            return try await correctMealTime(mealId: card.meal.id, eatenAt: eatenAt)
        case .deleteMeal(let card, _):
            return try await deleteMeal(id: card.meal.id)
        case .retryMealEstimation(let card):
            return try await retryMealEstimation(mealId: card.meal.id)
        case .addDish(let typedName, let card):
            return try await addDish(named: typedName, toMeal: card.meal.id)
        case .renameDish(let dish, let typedName):
            return try await renameDish(dish, to: typedName)
        case .correctDishQuantity(let dish, let value):
            return try await correctDishQuantity(dish, to: value)
        case .correctIngredientQuantity(let ingredient, let quantity):
            return try await correctIngredientQuantity(ingredient, to: quantity)
        case .enterIngredient(let entry):
            return try await enterIngredient(entry)
        case .estimateIngredient(let request):
            return try await estimateIngredient(request)
        case .deleteIngredient(let ingredient):
            return try await deleteIngredient(id: ingredient.id)
        case .deleteDish(let dish):
            return try await deleteDish(id: dish.id)
        case .sendText(let draft):
            return try await sendText(draft.text)
        case .resendAsConversation(let sentTextId, _):
            return try await resendAsConversation(sentTextId: sentTextId)
        case .recordPhotoConversationAsMeal(let sentTextId):
            return try await recordPhotoConversationAsMeal(sentTextId: sentTextId)
        case .resendReply(let sentTextId, _):
            return try await resend(sentTextId: sentTextId)
        case .answerMealFeedbackQuestion(let answer):
            return try await answerMealFeedbackQuestion(answer)
        case .setShowsMealFeedback(let showsMealFeedback):
            let setting = try await settingShowsMealFeedback(showsMealFeedback)
            return try await apply { setting }
        case .setRemembersFromConversation(let remembersFromConversation):
            return try await setRemembersFromConversation(remembersFromConversation)
        case .setRemembersHealthConditions(let remembersHealthConditions):
            return try await setRemembersHealthConditions(remembersHealthConditions)
        case .setRemindsMeals(let remindsMeals):
            return try await setRemindsMeals(remindsMeals)
        case .setRemindsWeight(let remindsWeight):
            return try await setRemindsWeight(remindsWeight)
        case .addPersonalNote(let typedBody):
            return try await addPersonalNote(typedBody)
        case .rewritePersonalNote(let note, let typedBody):
            return try await rewritePersonalNote(id: note.id, to: typedBody)
        case .deletePersonalNote(let note):
            return try await deletePersonalNote(id: note.id)
        case .answerPersonalNoteQuestion(let changeId, let remembers):
            return try await answerPersonalNoteQuestion(changeId: changeId, remembers: remembers)
        case .undoPersonalNoteChange(let changeId):
            return try await undoPersonalNoteChange(changeId: changeId)
        case .undoMealCorrections(let aiUtteranceId):
            return try await undoMealCorrections(aiUtteranceId: aiUtteranceId)
        case .answerAmountQuestion(let question, let grams):
            return try await answerAmountQuestion(ofMeal: question.mealId, grams: grams)
        case .answerMissingMealQuestion(let question, let answer):
            return try await answerMissingMealQuestion(id: question.id, answer)
        }
    }

    func setSendsUsageData(_ sendsUsageData: Bool) async throws {
        var settings = try await accountSettings()
        settings.sendsUsageData = sendsUsageData
        _ = try await save(
            settings,
            enqueuing: .updateAccountSettings(id: settings.id, sendsUsageData: sendsUsageData))
    }

    @discardableResult
    private func apply(_ result: () throws -> SyncBoxResult?) async throws -> Written {
        try await errorReporting.reportingCacheSaveFailure {
            guard let result = try result() else { return .unwritten }
            try await store.apply(result)
            return .written(recordCount: 1)
        }
    }

    private func pending<Write>(_ write: Write) -> Pending<Write> {
        Pending(enqueuedAt: now(), write: write)
    }

    private func accountSettings() async throws -> AccountSettings {
        let current = try await store.accountSettings()
        return AccountSettings(
            id: AccountSettings.id(forAccountId: accountId),
            sendsUsageData: UsageDataSetting.sendsUsageData(current),
            showsMealFeedback: current?.showsMealFeedback,
            remembersFromConversation: current?.remembersFromConversation,
            remembersHealthConditions: current?.remembersHealthConditions,
            remindsMeals: current?.remindsMeals, remindsWeight: current?.remindsWeight)
    }

    private func settingShowsMealFeedback(_ showsMealFeedback: Bool) async throws -> SyncBoxResult {
        var settings = try await accountSettings()
        settings.showsMealFeedback = showsMealFeedback
        return try AccountSettingsSyncKind().saving(
            settings,
            enqueuing: pending(
                .updateMealFeedbackSetting(
                    id: settings.id, showsMealFeedback: showsMealFeedback)))
    }

    private func answerMealFeedbackQuestion(_ answer: MealFeedbackAnswer) async throws -> Written {
        switch answer {
        case .nothing:
            let setting = try await settingShowsMealFeedback(false)
            return try await apply { setting }
        case .interest(let interest):
            let note = try await addingPersonalNote(for: interest)
            let setting = try await settingShowsMealFeedback(true)
            return try await apply {
                SyncBoxResult(
                    enqueuing: (note?.enqueuing ?? []) + setting.enqueuing,
                    kindChanges: (note?.kindChanges ?? []) + setting.kindChanges)
            }
        }
    }

    private func addingPersonalNote(for interest: MealFeedbackInterest) async throws
        -> SyncBoxResult?
    {
        let notes = try await store.personalNotes()
        let body = PersonalNote.acceptedBody(typed: interest.personalNoteBody)
        guard !notes.contains(where: { $0.body == body }) else { return nil }
        return try adding(personalNote: interest.personalNoteBody, to: notes)
    }

    private func setRemembersFromConversation(_ remembersFromConversation: Bool) async throws
        -> Written
    {
        var settings = try await accountSettings()
        settings.remembersFromConversation = remembersFromConversation
        return try await save(
            settings,
            enqueuing: .updatePersonalNoteReadingSetting(
                id: settings.id, remembersFromConversation: remembersFromConversation))
    }

    private func setRemembersHealthConditions(_ remembersHealthConditions: Bool) async throws
        -> Written
    {
        var settings = try await accountSettings()
        settings.remembersHealthConditions = remembersHealthConditions
        return try await save(
            settings,
            enqueuing: .updateHealthConditionNoteSetting(
                id: settings.id, remembersHealthConditions: remembersHealthConditions))
    }

    private func setRemindsMeals(_ remindsMeals: Bool) async throws -> Written {
        var settings = try await accountSettings()
        settings.remindsMeals = remindsMeals
        return try await save(
            settings,
            enqueuing: .updateMealReminderSetting(id: settings.id, remindsMeals: remindsMeals))
    }

    private func setRemindsWeight(_ remindsWeight: Bool) async throws -> Written {
        var settings = try await accountSettings()
        settings.remindsWeight = remindsWeight
        return try await save(
            settings,
            enqueuing: .updateWeightReminderSetting(id: settings.id, remindsWeight: remindsWeight))
    }

    private func save(_ settings: AccountSettings, enqueuing write: AccountSettingsWrite)
        async throws -> Written
    {
        try await apply {
            try AccountSettingsSyncKind().saving(settings, enqueuing: pending(write))
        }
    }

    private func addPersonalNote(_ typedBody: String) async throws -> Written {
        let added = try adding(personalNote: typedBody, to: try await store.personalNotes())
        return try await apply { added }
    }

    private func adding(personalNote typedBody: String, to notes: [PersonalNote]) throws
        -> SyncBoxResult?
    {
        guard let body = PersonalNote.acceptedBody(typed: typedBody),
            PersonalNoteLimit.exceeded(saving: body, over: nil, in: notes) == nil
        else { return nil }
        let note = PersonalNote(id: UUID(), body: body, addedAt: now())
        return try PersonalNoteSyncing().saving(
            note, forgettingPreviousBodyIn: [],
            enqueuing: pending(.create(id: note.id, body: body)))
    }

    private func rewritePersonalNote(id noteId: UUID, to typedBody: String) async throws -> Written
    {
        let notes = try await store.personalNotes()
        guard let note = notes.first(where: { $0.id == noteId }) else {
            return try await addPersonalNote(typedBody)
        }
        guard let body = PersonalNote.acceptedBody(typed: typedBody), body != note.body,
            PersonalNoteLimit.exceeded(saving: body, over: noteId, in: notes) == nil
        else { return .unwritten }
        let readings = try await store.personalNoteReadings()
        return try await apply {
            try PersonalNoteSyncing().saving(
                PersonalNote(id: noteId, body: body, addedAt: note.addedAt),
                forgettingPreviousBodyIn: readings,
                enqueuing: pending(.update(id: noteId, body: body)))
        }
    }

    private func deletePersonalNote(id noteId: UUID) async throws -> Written {
        try await apply {
            try PersonalNoteSyncing().deleting(
                noteId: noteId, enqueuing: pending(.delete(id: noteId)))
        }
    }

    private func answerPersonalNoteQuestion(changeId: UUID, remembers: Bool) async throws
        -> Written
    {
        let readings = try await store.personalNoteReadings()
        guard let reading = readings.first(where: { $0.change(id: changeId) != nil }) else {
            throw SyncEngine.UnknownRecordError(recordId: changeId)
        }
        let write = pending(
            PersonalNoteReadingWrite.answerQuestion(
                sentTextId: reading.sentTextId, changeId: changeId, remembers: remembers))
        let answered =
            remembers
            ? try PersonalNoteReadingSyncing().remembering(
                changeId: changeId, in: reading, at: now(), enqueuing: write)
            : try PersonalNoteReadingSyncing().declining(
                changeId: changeId, in: readings, settings: try await accountSettings(),
                enqueuing: write)
        return try await apply { answered }
    }

    private func undoPersonalNoteChange(changeId: UUID) async throws -> Written {
        guard
            let reading = try await store.personalNoteReadings().first(where: {
                $0.change(id: changeId) != nil
            })
        else { throw SyncEngine.UnknownRecordError(recordId: changeId) }
        let undone = try PersonalNoteReadingSyncing().undoing(
            changeId: changeId, in: reading, notes: try await store.personalNotes(),
            enqueuing: pending(.undoChange(sentTextId: reading.sentTextId, changeId: changeId)))
        return try await apply { undone }
    }

    private func undoMealCorrections(aiUtteranceId: UUID) async throws -> Written {
        guard let reply = try await store.aiUtterance(id: aiUtteranceId) else {
            throw SyncEngine.UnknownRecordError(recordId: aiUtteranceId)
        }
        let undone = try AiUtteranceSyncing().undoingMealCorrections(
            of: reply, enqueuing: pending(.undoMealCorrections(aiUtteranceId: aiUtteranceId)))
        return try await apply { undone }
    }

    private func answerAmountQuestion(ofMeal mealId: UUID, grams: Double) async throws -> Written {
        guard
            let question = try await store.amountQuestions().first(where: { $0.mealId == mealId }),
            let ingredient = try await store.ingredients().first(where: {
                $0.id == question.ingredientId
            })
        else { throw SyncEngine.UnknownRecordError(recordId: mealId) }
        let quantity = ingredient.quantity(ofGrams: grams)
        guard AcceptedRange.ingredientQuantity.bounds.contains(quantity) else { return .unwritten }
        let correction = try IngredientSyncing().correcting(
            ingredient, to: quantity,
            enqueuing: pending(.update(ingredientId: ingredient.id, quantity: quantity)))
        guard correction != nil || question.answer?.grams != grams else { return .unwritten }
        let answer = try AmountQuestionSyncing().answering(
            question, grams: grams, enqueuing: pending(.answer(mealId: mealId, grams: grams)))
        return try await apply {
            SyncBoxResult(
                enqueuing: (correction?.enqueuing ?? []) + answer.enqueuing,
                kindChanges: (correction?.kindChanges ?? []) + answer.kindChanges)
        }
    }

    private func answerMissingMealQuestion(
        id questionId: UUID, _ answer: MissingMealQuestion.Answer?
    ) async throws -> Written {
        guard
            let question = try await store.missingMealQuestions().first(where: {
                $0.id == questionId
            })
        else { throw SyncEngine.UnknownRecordError(recordId: questionId) }
        let answered = try MissingMealQuestionSyncing().answering(
            question, answer, enqueuing: pending(.answer(questionId: questionId, answer: answer)))
        return try await apply { answered }
    }

    private func saveWeight(_ write: WeightEntry.Write) async throws -> Written {
        switch write {
        case .create(let kilograms, let instant, let timeZone):
            let record = WeightRecord(
                id: UUID(),
                kilograms: kilograms,
                instant: instant,
                timeZone: timeZone,
                inputSource: .manual,
                version: 1
            )
            try await apply {
                try WeightRecordSyncing().saving(
                    record, enqueuing: pending(.createWeightRecord(record)))
            }
            return .weightSaved(record)
        case .correct(let record):
            guard try await store.weightRecord(id: record.id) != nil else {
                throw SyncEngine.UnknownRecordError(recordId: record.id)
            }
            try await apply {
                try WeightRecordSyncing().saving(
                    record, enqueuing: pending(.correctWeightRecord(record)))
            }
            return .weightSaved(record)
        }
    }

    private func recordPhotoMeals(
        _ draft: ComposerDraft, sentAt: Date, in timeZone: TimeZone
    ) async throws -> Written {
        guard draft.hasPhotos, draft.canSend else { return .unwritten }
        let meals = draft.meals(sentAt: sentAt, in: timeZone)
        guard try await !store.meals().contains(where: { $0.id == draft.mealId }) else {
            return .written(recordCount: meals.count)
        }
        let sentText = draft.sentText(sentAt: sentAt, in: timeZone)
        let originals = try await mealPhotos.draftOriginals(of: draft)
        do {
            for meal in meals {
                try await mealPhotos.keep(originals, of: meal)
            }
            try await apply {
                try MealSyncing().recording(
                    meals, sentText: sentText,
                    enqueuing: meals.map { pending(.create($0, sentText: sentText)) })
            }
        } catch {
            for meal in meals {
                await mealPhotos.discardPhotos(ofMeal: meal.id)
            }
            throw error
        }
        return .written(recordCount: meals.count)
    }

    private func recordUsualDishMeal(
        _ selection: UsualDishSelection, recordedAt: Date, in timeZone: TimeZone
    ) async throws -> Written {
        let dishes = try await store.dishes()
        let ingredientsByDish = Dictionary(
            grouping: try await store.ingredients(), by: \.dishId)
        let sources = selection.sourceDishIds.compactMap { sourceDishId in
            dishes.first { $0.id == sourceDishId }.map {
                (dish: $0, ingredients: ingredientsByDish[$0.id] ?? [])
            }
        }
        guard
            let copy = UsualDishMealCopy(
                sources: sources, recordedAt: recordedAt, timeZone: timeZone)
        else { return .unwritten }
        return try await apply {
            try MealSyncing().recordingUsualDishMeal(
                copy, enqueuing: pending(.createUsualDishMeal(copy.meal, dishes: copy.dishCopies)))
        }
    }

    private func correctMealTime(mealId: UUID, eatenAt: Date) async throws -> Written {
        guard let meal = try await store.meals().first(where: { $0.id == mealId }) else {
            throw SyncEngine.UnknownRecordError(recordId: mealId)
        }
        guard meal.eatenAt != eatenAt else { return .written(recordCount: 1) }
        return try await apply {
            try MealSyncing().correctingEatenAt(
                of: meal, to: eatenAt,
                enqueuing: pending(.update(mealId: mealId, eatenAt: eatenAt)))
        }
    }

    private func deleteMeal(id mealId: UUID) async throws -> Written {
        let dishes = try await store.dishes()
        let ingredients = try await store.ingredients()
        let written = try await apply {
            try MealSyncing().deleting(
                mealId: mealId, dishes: dishes, ingredients: ingredients,
                enqueuing: pending(.delete(mealId: mealId)))
        }
        await mealPhotos.discardPhotos(ofMeal: mealId)
        return written
    }

    private func retryMealEstimation(mealId: UUID) async throws -> Written {
        guard
            case .failedRetryable(let notBefore) = try await store.mealEstimationStatuses()[mealId],
            notBefore.map({ $0 <= now() }) ?? true
        else { return .unwritten }
        let retrying = try MealSyncing().retryingEstimation(
            mealId: mealId, enqueuing: pending(.retryEstimation(mealId: mealId)))
        return try await apply { retrying }
    }

    private func addDish(named typedName: String, toMeal mealId: UUID) async throws -> Written {
        guard try await store.meals().contains(where: { $0.id == mealId }) else {
            throw SyncEngine.UnknownRecordError(recordId: mealId)
        }
        guard let name = Dish.acceptedName(typed: typedName) else { return .unwritten }
        let lastPosition = try await store.dishes().filter { $0.mealId == mealId }
            .map(\.positionInMeal).max()
        let newDish = NewDish(
            id: UUID(), mealId: mealId, name: name,
            positionInMeal: lastPosition.map { $0 + 1 } ?? 0)
        let dish = Dish(
            id: newDish.id, mealId: mealId, name: name, quantity: nil,
            positionInMeal: newDish.positionInMeal, version: 1)
        return try await apply {
            try DishSyncing().adding(dish, enqueuing: pending(.create(newDish)))
        }
    }

    private func renameDish(_ shown: Dish, to typedName: String) async throws -> Written {
        let cached = try await cachedDish(id: shown.id)
        return try await correct(
            shown, cached: cached, with: DishEdit.renaming(cached, to: typedName))
    }

    private func correctDishQuantity(_ shown: Dish, to value: Double) async throws -> Written {
        let cached = try await cachedDish(id: shown.id)
        let ingredients = try await store.ingredients()
        return try await correct(
            shown, cached: cached,
            with: DishEdit.correctingQuantity(of: cached, ingredients: ingredients, to: value))
    }

    private func correct(_ shown: Dish, cached: Dish, with edit: DishEdit?) async throws -> Written
    {
        if let edit {
            try await apply {
                try DishSyncing().correcting(edit, enqueuing: pending(edit.write))
            }
        }
        return (edit?.dish ?? cached) == shown ? .unwritten : .written(recordCount: 1)
    }

    private func correctIngredientQuantity(_ shown: Ingredient, to quantity: Double) async throws
        -> Written
    {
        guard let cached = try await store.ingredients().first(where: { $0.id == shown.id }) else {
            throw SyncEngine.UnknownRecordError(recordId: shown.id)
        }
        var current = cached
        if let correction = try IngredientSyncing().correcting(
            cached, to: quantity,
            enqueuing: pending(.update(ingredientId: shown.id, quantity: quantity)))
        {
            try await apply { correction }
            current = try await store.ingredients().first(where: { $0.id == shown.id }) ?? cached
        }
        return current == shown ? .unwritten : .written(recordCount: 1)
    }

    private func enterIngredient(_ entry: IngredientEntry) async throws -> Written {
        _ = try await cachedDish(id: entry.dish.id)
        let kept = try await store.ingredients().filter {
            !entry.replacedIngredientIds.contains($0.id)
        }
        let entered = NewIngredient(
            id: UUID(), dishId: entry.dish.id, name: entry.name, quantity: entry.amount.quantity,
            unit: entry.amount.unit,
            nutrients: Dictionary(
                uniqueKeysWithValues: entry.nutrients.map { ($0.key.rawValue, $0.value) }),
            positionInDish: kept.nextPosition(inDish: entry.dish.id),
            replacedIngredientIds: entry.replacedIngredientIds)
        return try await apply {
            try IngredientSyncing().entering(entered, enqueuing: pending(.enter(entered)))
        }
    }

    private func estimateIngredient(_ request: IngredientEstimateRequest) async throws -> Written {
        _ = try await cachedDish(id: request.dishId)
        return try await apply {
            try DishSyncing().estimatingIngredient(enqueuing: pending(.estimateIngredient(request)))
        }
    }

    private func deleteIngredient(id ingredientId: UUID) async throws -> Written {
        guard try await store.ingredients().contains(where: { $0.id == ingredientId }) else {
            throw SyncEngine.UnknownRecordError(recordId: ingredientId)
        }
        return try await apply {
            try IngredientSyncing().deleting(
                ingredientId: ingredientId,
                enqueuing: pending(.delete(ingredientId: ingredientId)))
        }
    }

    private func deleteDish(id dishId: UUID) async throws -> Written {
        let ingredientIds = try await store.ingredients().filter { $0.dishId == dishId }.map(\.id)
        return try await apply {
            try DishSyncing().deleting(
                dishId: dishId, ingredientIds: ingredientIds,
                enqueuing: pending(.delete(dishId: dishId)))
        }
    }

    private func sendText(_ typedBody: String) async throws -> Written {
        guard let body = SentText.acceptedBody(typed: typedBody) else { return .unwritten }
        let sentText = SentText(id: UUID(), body: body, sentAt: now(), timeZone: timeZone())
        return try await apply {
            try SentTextSyncing().sending(sentText, enqueuing: pending(.create(sentText)))
        }
    }

    private func resendAsConversation(sentTextId: UUID) async throws -> Written {
        try await requireCachedSentText(id: sentTextId)
        let meals = try await store.meals()
        let dishes = try await store.dishes()
        let ingredients = try await store.ingredients()
        return try await apply {
            try SentTextSyncing().resendingAsConversation(
                sentTextId: sentTextId, meals: meals, dishes: dishes, ingredients: ingredients,
                enqueuing: pending(.resendAsConversation(sentTextId: sentTextId)))
        }
    }

    private func recordPhotoConversationAsMeal(sentTextId: UUID) async throws -> Written {
        try await requireCachedSentText(id: sentTextId)
        return try await apply {
            try SentTextSyncing().recordingAsMeal(
                enqueuing: pending(.recordAsMeal(sentTextId: sentTextId)))
        }
    }

    private func resend(sentTextId: UUID) async throws -> Written {
        try await requireCachedSentText(id: sentTextId)
        return try await apply {
            try SentTextSyncing().resending(enqueuing: pending(.resend(sentTextId: sentTextId)))
        }
    }

    private func cachedDish(id dishId: UUID) async throws -> Dish {
        guard let dish = try await store.dishes().first(where: { $0.id == dishId }) else {
            throw SyncEngine.UnknownRecordError(recordId: dishId)
        }
        return dish
    }

    private func requireCachedSentText(id sentTextId: UUID) async throws {
        guard try await store.sentTexts().contains(where: { $0.id == sentTextId }) else {
            throw SyncEngine.UnknownRecordError(recordId: sentTextId)
        }
    }
}
