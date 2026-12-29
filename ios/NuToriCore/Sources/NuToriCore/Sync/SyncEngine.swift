public import Foundation
public import NuToriAPI

public actor SyncEngine {
    public init(
        store: any SyncBox & RecordCacheReading,
        client: NuToriAPIClient,
        accountId: String,
        device: SyncDevice,
        timeZone: @escaping @Sendable () -> TimeZone,
        now: @escaping @Sendable () -> Date,
        readableKinds: Set<RecordKindName>,
        errorReporting: any ErrorReportingSession,
        weightHealthExport: any WeightHealthExport,
        nutritionHealthExport: any NutritionHealthExport,
        mealPhotos: MealPhotos
    ) {
        self.store = store
        self.client = client
        self.accountId = accountId
        self.device = device
        self.timeZone = timeZone
        self.now = now
        self.readableKinds = readableKinds
        self.errorReporting = errorReporting
        self.weightHealthExport = weightHealthExport
        self.nutritionHealthExport = nutritionHealthExport
        self.mealPhotos = mealPhotos
    }

    public func apply(_ edit: UserEdit, in timeZone: TimeZone) async throws -> UserEdit.Outcome {
        let written = try await write(edit, in: timeZone)
        guard case .written = written.outcome else { return .unwritten }
        switch edit.healthExport {
        case .none:
            break
        case .weightRecord:
            guard case .weightSaved(let record) = written else {
                assertionFailure("体重記録を書き出す編集が、体重記録を書いていない: \(edit)")
                break
            }
            exportToHealth([record])
        case .nutrition:
            exportNutritionToHealth()
        }
        return written.outcome
    }

    public func pendingAppearance() async throws -> PendingAppearance {
        PendingAppearance(
            pendingEntries: try await store.pendingEntries(), kinds: store.recordKinds)
    }

    public func sentTextsAwaitingResponse() async throws -> Set<UUID> {
        Timeline.Conversation(
            sentTexts: try await store.sentTexts(), statuses: try await store.sentTextStatuses(),
            replies: [], streams: [:]
        ).sentTextIdsAwaitingResponse(
            undelivered: UndeliveredRecords(
                pendingEntries: try await store.pendingEntries(), kinds: store.recordKinds))
    }

    public func setSendsUsageData(_ sendsUsageData: Bool) async throws {
        var settings = try await accountSettings()
        settings.sendsUsageData = sendsUsageData
        try await save(
            settings,
            enqueuing: .updateAccountSettings(id: settings.id, sendsUsageData: sendsUsageData))
    }

    public func usageDataSetting() async throws -> UsageDataSetting {
        UsageDataSetting(
            accountSettings: try await store.accountSettings(),
            hasCompletedInitialPull: try await store.syncState()?.hasCompletedInitialPull ?? false
        )
    }

    public func sync() async throws -> SyncResult {
        var rejectedWrites: [RejectedWrite] = []
        var awaitingPullWriteIds: [UUID] = []
        let stoppedBy: SyncResult.StopReason?
        if let pushStop = try await pushPendingWrites(
            collectingRejectionsIn: &rejectedWrites, awaitingPullIn: &awaitingPullWriteIds)
        {
            stoppedBy = pushStop
        } else {
            stoppedBy = try await pullChanges()
            if stoppedBy == nil, !awaitingPullWriteIds.isEmpty {
                try await errorReporting.reportingCacheSaveFailure {
                    try await store.apply(SyncBoxResult(resolvedWriteIds: awaitingPullWriteIds))
                }
            }
        }
        return SyncResult(
            rejectedWrites: rejectedWrites,
            ending: stoppedBy.map { .stopped($0) } ?? .finished
        )
    }

    public struct UnknownRecordError: Error, Equatable {
        public let recordId: UUID

        public init(recordId: UUID) {
            self.recordId = recordId
        }
    }

    private let store: any SyncBox & RecordCacheReading
    private let client: NuToriAPIClient
    private let accountId: String
    private let device: SyncDevice
    private let timeZone: @Sendable () -> TimeZone
    private let now: @Sendable () -> Date
    private let readableKinds: Set<RecordKindName>
    private let errorReporting: any ErrorReportingSession
    private let weightHealthExport: any WeightHealthExport
    private let nutritionHealthExport: any NutritionHealthExport
    private let mealPhotos: MealPhotos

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

    private func answeringMealFeedbackQuestion(_ answer: MealFeedbackAnswer) async throws
        -> SyncBoxResult
    {
        switch answer {
        case .nothing:
            return try await settingShowsMealFeedback(false)
        case .interest(let interest):
            let note = try await addingPersonalNote(for: interest)
            let setting = try await settingShowsMealFeedback(true)
            return SyncBoxResult(
                enqueuing: (note?.enqueuing ?? []) + setting.enqueuing,
                kindChanges: (note?.kindChanges ?? []) + setting.kindChanges)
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

    private func setRemembersFromConversation(_ remembersFromConversation: Bool) async throws {
        var settings = try await accountSettings()
        settings.remembersFromConversation = remembersFromConversation
        try await save(
            settings,
            enqueuing: .updatePersonalNoteReadingSetting(
                id: settings.id, remembersFromConversation: remembersFromConversation))
    }

    private func setRemembersHealthConditions(_ remembersHealthConditions: Bool) async throws {
        var settings = try await accountSettings()
        settings.remembersHealthConditions = remembersHealthConditions
        try await save(
            settings,
            enqueuing: .updateHealthConditionNoteSetting(
                id: settings.id, remembersHealthConditions: remembersHealthConditions))
    }

    private func setRemindsMeals(_ remindsMeals: Bool) async throws {
        var settings = try await accountSettings()
        settings.remindsMeals = remindsMeals
        try await save(
            settings,
            enqueuing: .updateMealReminderSetting(id: settings.id, remindsMeals: remindsMeals))
    }

    private func setRemindsWeight(_ remindsWeight: Bool) async throws {
        var settings = try await accountSettings()
        settings.remindsWeight = remindsWeight
        try await save(
            settings,
            enqueuing: .updateWeightReminderSetting(id: settings.id, remindsWeight: remindsWeight))
    }

    private func save(_ settings: AccountSettings, enqueuing write: AccountSettingsWrite)
        async throws
    {
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                AccountSettingsSyncKind().saving(settings, enqueuing: pending(write)))
        }
    }

    private func addPersonalNote(_ typedBody: String) async throws -> Written {
        try await apply(adding(personalNote: typedBody, to: try await store.personalNotes()))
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
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                PersonalNoteSyncing().saving(
                    PersonalNote(id: noteId, body: body, addedAt: note.addedAt),
                    forgettingPreviousBodyIn: readings,
                    enqueuing: pending(.update(id: noteId, body: body))))
        }
        return .written(recordCount: 1)
    }

    private func deletePersonalNote(id noteId: UUID) async throws {
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                PersonalNoteSyncing().deleting(
                    noteId: noteId, enqueuing: pending(.delete(id: noteId))))
        }
    }

    private func answerPersonalNoteQuestion(changeId: UUID, remembers: Bool) async throws
        -> Written
    {
        let readings = try await store.personalNoteReadings()
        guard let reading = readings.first(where: { $0.change(id: changeId) != nil }) else {
            throw UnknownRecordError(recordId: changeId)
        }
        let write = pending(
            PersonalNoteReadingWrite.answerQuestion(
                sentTextId: reading.sentTextId, changeId: changeId, remembers: remembers))
        return try await apply(
            remembers
                ? PersonalNoteReadingSyncing().remembering(
                    changeId: changeId, in: reading, at: now(), enqueuing: write)
                : PersonalNoteReadingSyncing().declining(
                    changeId: changeId, in: readings, settings: try await accountSettings(),
                    enqueuing: write))
    }

    private func undoPersonalNoteChange(changeId: UUID) async throws -> Written {
        guard
            let reading = try await store.personalNoteReadings().first(where: {
                $0.change(id: changeId) != nil
            })
        else { throw UnknownRecordError(recordId: changeId) }
        return try await apply(
            PersonalNoteReadingSyncing().undoing(
                changeId: changeId, in: reading, notes: try await store.personalNotes(),
                enqueuing: pending(
                    .undoChange(sentTextId: reading.sentTextId, changeId: changeId))))
    }

    private func undoMealCorrections(aiUtteranceId: UUID) async throws -> Written {
        guard let reply = try await store.aiUtterance(id: aiUtteranceId) else {
            throw UnknownRecordError(recordId: aiUtteranceId)
        }
        return try await apply(
            AiUtteranceSyncing().undoingMealCorrections(
                of: reply, enqueuing: pending(.undoMealCorrections(aiUtteranceId: aiUtteranceId))))
    }

    private func answerAmountQuestion(ofMeal mealId: UUID, grams: Double) async throws -> Written {
        guard
            let question = try await store.amountQuestions().first(where: { $0.mealId == mealId }),
            let ingredient = try await store.ingredients().first(where: {
                $0.id == question.ingredientId
            })
        else { throw UnknownRecordError(recordId: mealId) }
        let quantity = ingredient.quantity(ofGrams: grams)
        guard AcceptedRange.ingredientQuantity.bounds.contains(quantity) else { return .unwritten }
        let correction = try IngredientSyncing().correcting(
            ingredient, to: quantity,
            enqueuing: pending(.update(ingredientId: ingredient.id, quantity: quantity)))
        guard correction != nil || question.answer?.grams != grams else { return .unwritten }
        let answer = try AmountQuestionSyncing().answering(
            question, grams: grams, enqueuing: pending(.answer(mealId: mealId, grams: grams)))
        return try await apply(
            SyncBoxResult(
                enqueuing: (correction?.enqueuing ?? []) + answer.enqueuing,
                kindChanges: (correction?.kindChanges ?? []) + answer.kindChanges))
    }

    private func answerMissingMealQuestion(
        id questionId: UUID, _ answer: MissingMealQuestion.Answer?
    ) async throws -> Written {
        guard
            let question = try await store.missingMealQuestions().first(where: {
                $0.id == questionId
            })
        else { throw UnknownRecordError(recordId: questionId) }
        return try await apply(
            MissingMealQuestionSyncing().answering(
                question, answer,
                enqueuing: pending(.answer(questionId: questionId, answer: answer))))
    }

    private func apply(_ result: SyncBoxResult?) async throws -> Written {
        guard let result else { return .unwritten }
        try await errorReporting.reportingCacheSaveFailure { try await store.apply(result) }
        return .written(recordCount: 1)
    }

    private func save(_ write: WeightEntry.Write) async throws -> WeightRecord {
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
            try await errorReporting.reportingCacheSaveFailure {
                try await store.apply(
                    WeightRecordSyncing().saving(
                        record, enqueuing: pending(.createWeightRecord(record))))
            }
            return record
        case .correct(let record):
            guard try await store.weightRecord(id: record.id) != nil else {
                throw UnknownRecordError(recordId: record.id)
            }
            try await errorReporting.reportingCacheSaveFailure {
                try await store.apply(
                    WeightRecordSyncing().saving(
                        record,
                        enqueuing: pending(.correctWeightRecord(record))
                    )
                )
            }
            return record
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
            try await errorReporting.reportingCacheSaveFailure {
                try await store.apply(
                    MealSyncing().recording(
                        meals, sentText: sentText,
                        enqueuing: meals.map { pending(.create($0, sentText: sentText)) }))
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
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                MealSyncing().recordingUsualDishMeal(
                    copy,
                    enqueuing: pending(.createUsualDishMeal(copy.meal, dishes: copy.dishCopies))))
        }
        return .written(recordCount: 1)
    }

    private func correctMealTime(mealId: UUID, eatenAt: Date) async throws {
        guard let meal = try await store.meals().first(where: { $0.id == mealId }) else {
            throw UnknownRecordError(recordId: mealId)
        }
        guard meal.eatenAt != eatenAt else { return }
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                MealSyncing().correctingEatenAt(
                    of: meal, to: eatenAt,
                    enqueuing: pending(.update(mealId: mealId, eatenAt: eatenAt))))
        }
    }

    private func deleteMeal(id mealId: UUID) async throws {
        let dishes = try await store.dishes()
        let ingredients = try await store.ingredients()
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                MealSyncing().deleting(
                    mealId: mealId, dishes: dishes, ingredients: ingredients,
                    enqueuing: pending(.delete(mealId: mealId))))
        }
        await mealPhotos.discardPhotos(ofMeal: mealId)
    }

    private func retryMealEstimation(mealId: UUID) async throws -> Written {
        guard
            case .failedRetryable(let notBefore) = try await store.mealEstimationStatuses()[mealId],
            notBefore.map({ $0 <= now() }) ?? true
        else { return .unwritten }
        return try await apply(
            MealSyncing().retryingEstimation(
                mealId: mealId, enqueuing: pending(.retryEstimation(mealId: mealId))))
    }

    private func addDish(named typedName: String, toMeal mealId: UUID) async throws -> Dish? {
        guard try await store.meals().contains(where: { $0.id == mealId }) else {
            throw UnknownRecordError(recordId: mealId)
        }
        guard let name = Dish.acceptedName(typed: typedName) else { return nil }
        let lastPosition = try await store.dishes().filter { $0.mealId == mealId }
            .map(\.positionInMeal).max()
        let newDish = NewDish(
            id: UUID(), mealId: mealId, name: name,
            positionInMeal: lastPosition.map { $0 + 1 } ?? 0)
        let dish = Dish(
            id: newDish.id, mealId: mealId, name: name, quantity: nil,
            positionInMeal: newDish.positionInMeal, version: 1)
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(DishSyncing().adding(dish, enqueuing: pending(.create(newDish))))
        }
        return dish
    }

    private func renameDish(id dishId: UUID, to typedName: String) async throws -> Dish {
        let dish = try await cachedDish(id: dishId)
        guard let edit = DishEdit.renaming(dish, to: typedName) else { return dish }
        try await applyDishEdit(edit)
        return edit.dish
    }

    private func correctDishQuantity(id dishId: UUID, to value: Double) async throws -> Dish {
        let dish = try await cachedDish(id: dishId)
        let ingredients = try await store.ingredients()
        guard let edit = DishEdit.correctingQuantity(of: dish, ingredients: ingredients, to: value)
        else {
            return dish
        }
        try await applyDishEdit(edit)
        return edit.dish
    }

    private func correctIngredientQuantity(id ingredientId: UUID, to quantity: Double) async throws
        -> Ingredient
    {
        guard
            let ingredient = try await store.ingredients().first(where: { $0.id == ingredientId })
        else {
            throw UnknownRecordError(recordId: ingredientId)
        }
        guard
            let result = try IngredientSyncing().correcting(
                ingredient, to: quantity,
                enqueuing: pending(.update(ingredientId: ingredientId, quantity: quantity)))
        else {
            return ingredient
        }
        try await errorReporting.reportingCacheSaveFailure { try await store.apply(result) }
        return try await store.ingredients().first(where: { $0.id == ingredientId }) ?? ingredient
    }

    private func enterIngredient(_ entry: IngredientEntry) async throws {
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
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                IngredientSyncing().entering(entered, enqueuing: pending(.enter(entered))))
        }
    }

    private func estimateIngredient(_ request: IngredientEstimateRequest) async throws {
        _ = try await cachedDish(id: request.dishId)
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                DishSyncing().estimatingIngredient(
                    enqueuing: pending(.estimateIngredient(request))))
        }
    }

    private func deleteIngredient(id ingredientId: UUID) async throws {
        guard try await store.ingredients().contains(where: { $0.id == ingredientId }) else {
            throw UnknownRecordError(recordId: ingredientId)
        }
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                IngredientSyncing().deleting(
                    ingredientId: ingredientId,
                    enqueuing: pending(.delete(ingredientId: ingredientId))))
        }
    }

    private func deleteDish(id dishId: UUID) async throws {
        let ingredientIds = try await store.ingredients().filter { $0.dishId == dishId }.map(\.id)
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                DishSyncing().deleting(
                    dishId: dishId, ingredientIds: ingredientIds,
                    enqueuing: pending(.delete(dishId: dishId))))
        }
    }

    private func sendText(_ typedBody: String) async throws -> SentText? {
        guard let body = SentText.acceptedBody(typed: typedBody) else { return nil }
        let sentText = SentText(id: UUID(), body: body, sentAt: now(), timeZone: timeZone())
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                SentTextSyncing().sending(sentText, enqueuing: pending(.create(sentText))))
        }
        return sentText
    }

    private func resendAsConversation(sentTextId: UUID) async throws {
        try await requireCachedSentText(id: sentTextId)
        let meals = try await store.meals()
        let dishes = try await store.dishes()
        let ingredients = try await store.ingredients()
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                SentTextSyncing().resendingAsConversation(
                    sentTextId: sentTextId, meals: meals, dishes: dishes,
                    ingredients: ingredients,
                    enqueuing: pending(.resendAsConversation(sentTextId: sentTextId))))
        }
    }

    private func resend(sentTextId: UUID) async throws {
        try await requireCachedSentText(id: sentTextId)
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                SentTextSyncing().resending(enqueuing: pending(.resend(sentTextId: sentTextId))))
        }
    }

    private enum Written {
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

    private func write(_ edit: UserEdit, in timeZone: TimeZone)
        async throws -> Written
    {
        switch edit {
        case .saveWeight(let write):
            let record = try await save(write)
            return .weightSaved(record)
        case .recordPhotoMeals(let draft, let sentAt):
            return try await recordPhotoMeals(draft, sentAt: sentAt, in: timeZone)
        case .recordUsualDishMeal(let selection, let recordedAt):
            return try await recordUsualDishMeal(selection, recordedAt: recordedAt, in: timeZone)
        case .correctMealTime(let card, let eatenAt):
            try await correctMealTime(mealId: card.meal.id, eatenAt: eatenAt)
            return .written(recordCount: 1)
        case .deleteMeal(let card, _):
            try await deleteMeal(id: card.meal.id)
            return .written(recordCount: 1)
        case .retryMealEstimation(let card):
            return try await retryMealEstimation(mealId: card.meal.id)
        case .addDish(let typedName, let card):
            let dish = try await addDish(named: typedName, toMeal: card.meal.id)
            return dish == nil ? .unwritten : .written(recordCount: 1)
        case .renameDish(let dish, let typedName):
            let renamed = try await renameDish(id: dish.id, to: typedName)
            return renamed == dish ? .unwritten : .written(recordCount: 1)
        case .correctDishQuantity(let dish, let value):
            let corrected = try await correctDishQuantity(id: dish.id, to: value)
            return corrected == dish ? .unwritten : .written(recordCount: 1)
        case .correctIngredientQuantity(let ingredient, let quantity):
            let corrected = try await correctIngredientQuantity(
                id: ingredient.id, to: quantity)
            return corrected == ingredient ? .unwritten : .written(recordCount: 1)
        case .enterIngredient(let entry):
            try await enterIngredient(entry)
            return .written(recordCount: 1)
        case .estimateIngredient(let request):
            try await estimateIngredient(request)
            return .written(recordCount: 1)
        case .deleteIngredient(let ingredient):
            try await deleteIngredient(id: ingredient.id)
            return .written(recordCount: 1)
        case .deleteDish(let dish):
            try await deleteDish(id: dish.id)
            return .written(recordCount: 1)
        case .sendText(let draft):
            let sentText = try await sendText(draft.text)
            return sentText == nil ? .unwritten : .written(recordCount: 1)
        case .resendAsConversation(let sentTextId, _):
            try await resendAsConversation(sentTextId: sentTextId)
            return .written(recordCount: 1)
        case .resendReply(let sentTextId, _):
            try await resend(sentTextId: sentTextId)
            return .written(recordCount: 1)
        case .answerMealFeedbackQuestion(let answer):
            return try await apply(answeringMealFeedbackQuestion(answer))
        case .setShowsMealFeedback(let showsMealFeedback):
            return try await apply(settingShowsMealFeedback(showsMealFeedback))
        case .setRemembersFromConversation(let remembersFromConversation):
            try await setRemembersFromConversation(remembersFromConversation)
            return .written(recordCount: 1)
        case .setRemembersHealthConditions(let remembersHealthConditions):
            try await setRemembersHealthConditions(remembersHealthConditions)
            return .written(recordCount: 1)
        case .setRemindsMeals(let remindsMeals):
            try await setRemindsMeals(remindsMeals)
            return .written(recordCount: 1)
        case .setRemindsWeight(let remindsWeight):
            try await setRemindsWeight(remindsWeight)
            return .written(recordCount: 1)
        case .addPersonalNote(let typedBody):
            return try await addPersonalNote(typedBody)
        case .rewritePersonalNote(let note, let typedBody):
            return try await rewritePersonalNote(id: note.id, to: typedBody)
        case .deletePersonalNote(let note):
            try await deletePersonalNote(id: note.id)
            return .written(recordCount: 1)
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

    private func cachedDish(id dishId: UUID) async throws -> Dish {
        guard let dish = try await store.dishes().first(where: { $0.id == dishId }) else {
            throw UnknownRecordError(recordId: dishId)
        }
        return dish
    }

    private func requireCachedSentText(id sentTextId: UUID) async throws {
        guard try await store.sentTexts().contains(where: { $0.id == sentTextId }) else {
            throw UnknownRecordError(recordId: sentTextId)
        }
    }

    private func applyDishEdit(_ edit: DishEdit) async throws {
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                DishSyncing().correcting(edit, enqueuing: pending(edit.write)))
        }
    }

    private func pending<Write>(_ write: Write) -> Pending<Write> {
        Pending(enqueuedAt: now(), write: write)
    }

    private func pushPendingWrites(
        collectingRejectionsIn rejectedWrites: inout [RejectedWrite],
        awaitingPullIn awaitingPullWriteIds: inout [UUID]
    ) async throws -> SyncResult.StopReason? {
        // 1回の要求で送る書き込みの数の上限。正本はサーバーの `maximumWritesPerRequest`
        let maximumWritesPerRequest = 500
        let outgoing = try outgoingWrites(in: try await store.pendingEntries())
        let sending = outgoing.sending
        for batchStart in stride(from: 0, to: sending.count, by: maximumWritesPerRequest) {
            let batchEnd = min(batchStart + maximumWritesPerRequest, sending.count)
            let batch = sending[batchStart..<batchEnd]
            let clientState = await clientState(
                pendingWrites: outgoing.held + sending[batchStart...].map(\.entry))
            let result: NuToriAPIClient.PushSyncWritesResult
            do {
                result = try await client.pushSyncWrites(
                    batch.map(\.write),
                    isFinalBatch: batchEnd == sending.count,
                    clientState: clientState
                )
            } catch is CancellationError {
                throw CancellationError()
            } catch  where error.isAppBuildUnsupported {
                return .appBuildUnsupported
            } catch {
                try Task.checkCancellation()
                await errorReporting.report(error, as: .sync)
                return .unavailable
            }
            switch result {
            case .pushed(let results):
                try await resolve(
                    batch.map(\.entry), with: results, rejectedWrites: &rejectedWrites,
                    awaitingPullWriteIds: &awaitingPullWriteIds)
            case .badRequest:
                return .badRequest
            case .sessionExpired:
                return .sessionExpired
            case .rateLimited:
                return .rateLimited
            }
        }
        return nil
    }

    private func kind(named name: RecordKindName) throws -> any SyncedRecordKind {
        guard let kind = store.recordKinds.first(where: { $0.name == name }) else {
            throw UnknownRecordKindError.notRegistered(name)
        }
        return kind
    }

    private func writes(for entry: PendingEntry) throws -> any RecordKindWrites {
        guard let writes = try kind(named: entry.kind).writes else {
            throw UnknownRecordKindError.serverOnly(entry.kind)
        }
        return writes
    }

    private func outgoingWrites(in pending: [PendingEntry]) throws -> (
        sending: [(entry: PendingEntry, write: SyncWrite)], held: [PendingEntry]
    ) {
        var sending: [(entry: PendingEntry, write: SyncWrite)] = []
        for (index, entry) in pending.enumerated() {
            guard let write = try syncWrite(for: entry) else {
                return (sending, Array(pending[index...]))
            }
            sending.append((entry, write))
        }
        return (sending, [])
    }

    private func syncWrite(for entry: PendingEntry) throws -> SyncWrite? {
        do {
            return try writes(for: entry).syncWrite(for: entry)
        } catch is PendingEntry.InvalidContentError {
            return nil
        }
    }

    private func resolve(
        _ batch: [PendingEntry],
        with results: [SyncWriteResult],
        rejectedWrites: inout [RejectedWrite],
        awaitingPullWriteIds: inout [UUID]
    ) async throws {
        let resultsByWriteId = Dictionary(
            results.map { ($0.writeId, $0) },
            uniquingKeysWith: { first, _ in first }
        )
        var resolvedWriteIds: [UUID] = []
        var currentChanges: [RecordKindName: [SyncChange]] = [:]
        let shown =
            results.contains { if case .rejected = $0.outcome { true } else { false } }
            ? ShownRecords(
                meals: try await store.meals(), dishes: try await store.dishes(),
                ingredients: try await store.ingredients())
            : ShownRecords.none
        for entry in batch {
            guard let result = resultsByWriteId[entry.writeId] else {
                continue
            }
            guard case .rejected(let reason) = result.outcome else {
                if UnsentDishWrite.byDishId(in: [entry]).isEmpty {
                    resolvedWriteIds.append(entry.writeId)
                } else {
                    awaitingPullWriteIds.append(entry.writeId)
                }
                continue
            }
            resolvedWriteIds.append(entry.writeId)
            let rejection = try writes(for: entry).rejection(
                of: entry, reason: reason, current: result.current, shown: shown)
            if let rejected = rejection.rejectedWrite {
                rejectedWrites.append(rejected)
            }
            switch result.current {
            case .value(let change), .deleted(let change):
                currentChanges[entry.kind, default: []].append(change)
            case .absent, nil:
                break
            }
            for change in rejection.removingChanges {
                currentChanges[change.kindName ?? entry.kind, default: []].append(change)
            }
        }
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                SyncBoxResult(
                    resolvedWriteIds: resolvedWriteIds,
                    kindChanges: currentChanges.filter { !$0.value.isEmpty }
                        .sorted { $0.key < $1.key }
                        .map { KindChanges.owned(by: $0.key, in: $0.value) }
                ))
        }
        await discardPhotos(ofDeletedMealsIn: currentChanges[MealSyncing.kindName] ?? [])
    }

    private func discardPhotos(ofDeletedMealsIn changes: [SyncChange]) async {
        for mealId in MealSyncing().current(from: changes).removedMealIds {
            await mealPhotos.discardPhotos(ofMeal: mealId)
        }
    }

    private func pullChanges() async throws -> SyncResult.StopReason? {
        do {
            let stoppedBy = try await pullPages()
            await store.showHeld()
            return stoppedBy
        } catch {
            await store.showHeld()
            throw error
        }
    }

    private func pullPages() async throws -> SyncResult.StopReason? {
        var state = try await syncStateReadingCurrentKinds()
        while true {
            let clientState = await clientState(pendingWrites: try await store.pendingEntries())
            let result: NuToriAPIClient.PullSyncChangesResult
            do {
                result = try await client.pullSyncChanges(
                    afterSequence: state.afterSequence,
                    clientState: clientState
                )
            } catch is CancellationError {
                throw CancellationError()
            } catch  where error.isAppBuildUnsupported {
                return .appBuildUnsupported
            } catch {
                try Task.checkCancellation()
                await errorReporting.report(error, as: .sync)
                return .unavailable
            }
            switch result {
            case .pulled(let page):
                let kinds = store.recordKinds
                let ownedChanges = kinds.map { kind in
                    KindChanges.owned(by: kind.name, in: page.changes)
                }.filter { !$0.changes.isEmpty }
                let revised = try await revisedManualRecords(
                    in: WeightRecordSyncing().current(from: page.changes).records)
                state = SyncState(
                    afterSequence: page.nextAfterSequence,
                    hasCompletedInitialPull: state.hasCompletedInitialPull || !page.hasMore,
                    readableKinds: readableKinds,
                    startedOn: page.startedOn
                )
                try await errorReporting.reportingCacheSaveFailure {
                    try await store.apply(
                        SyncBoxResult(kindChanges: ownedChanges, syncState: state),
                        showingOnly: Self.kindsShownBeforePullEnds(in: page.changes))
                }
                await discardPhotos(ofDeletedMealsIn: page.changes)
                exportToHealth(revised)
                if !page.hasMore {
                    exportNutritionToHealth()
                    return nil
                }
            case .badRequest:
                return .badRequest
            case .sessionExpired:
                return .sessionExpired
            case .rateLimited:
                return .rateLimited
            }
        }
    }

    private static func kindsShownBeforePullEnds(in changes: [SyncChange]) -> Set<RecordKindName> {
        MealSyncing().current(from: changes).removedMealIds.isEmpty ? [.notice] : [.notice, .meal]
    }

    private func syncStateReadingCurrentKinds() async throws -> SyncState {
        guard let saved = try await store.syncState() else {
            return SyncState(
                afterSequence: 0,
                hasCompletedInitialPull: false,
                readableKinds: readableKinds,
                startedOn: nil
            )
        }
        if readableKinds.isSubset(of: saved.readableKinds),
            saved.readingVersion >= SyncState.currentReadingVersion
        {
            return saved
        }
        let restarted = SyncState(
            afterSequence: 0,
            hasCompletedInitialPull: saved.hasCompletedInitialPull,
            readableKinds: readableKinds,
            startedOn: saved.startedOn
        )
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(SyncBoxResult(syncState: restarted))
        }
        return restarted
    }

    private func revisedManualRecords(in incoming: [WeightRecord]) async throws -> [WeightRecord] {
        var revised: [WeightRecord] = []
        for record in incoming {
            switch record.inputSource {
            case .imported:
                continue
            case .manual:
                guard let cached = try await store.weightRecord(id: record.id),
                    record.version > cached.version
                else { continue }
                revised.append(record)
            }
        }
        return revised
    }

    // ヘルスケアは写しで、返事をしないことがあるので、書き出しの終わりを待たずに書き込みと同期を終える
    private func exportToHealth(_ records: [WeightRecord]) {
        guard !records.isEmpty else { return }
        Task { [weightHealthExport] in
            for record in records {
                try? await weightHealthExport.exportWeightRecord(record)
            }
        }
    }

    private func exportNutritionToHealth() {
        Task { [nutritionHealthExport] in try? await nutritionHealthExport.exportNutrition() }
    }

    private func clientState(pendingWrites: [PendingEntry]) async -> SyncClientState {
        let pendingPhotoCount = await mealPhotos.pendingUploadCount()
        let currentTime = now()
        return SyncClientState(
            deviceId: device.deviceId,
            timeZone: timeZone(),
            appVersion: device.appVersion,
            osVersion: device.osVersion,
            pendingWriteCount: pendingWrites.count,
            oldestPendingWriteAge: pendingWrites.map(\.enqueuedAt).min().map {
                .seconds(max(0, currentTime.timeIntervalSince($0)))
            },
            pendingPhotoCount: pendingPhotoCount
        )
    }
}
