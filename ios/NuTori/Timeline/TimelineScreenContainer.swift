import Foundation
import NuToriCore
import SwiftData
import SwiftUI

struct TimelineScreenContainer: View {
    let clock: DeviceClock
    let rejectedLines: [RejectedLine]
    let pendingAppearance: PendingAppearance
    let capture: (ClientUsageEvent) async -> Void
    let reminderLanding: ReminderLanding?
    let noteReminderLanded: () -> Void
    let quickStart: QuickStart?
    let firstMealReminderAt: Date?
    let noteQuickStarted: () -> Void
    let requestNotificationPermission: () async -> Void
    let prepareWeightEntry: () async -> Void
    let performEdit: (UserEdit) async -> UserEdit.Outcome
    let replyStreams: [UUID: ReplyStream]
    let goalSetup: GoalSetupSession
    let accountActions: AccountActions
    let paywallActions: PaywallActions
    let mealActions: MealActions
    let composerDraft: ComposerDraftKeeper
    let holdsMealOriginals: (_ mealId: UUID) async -> Bool

    var body: some View {
        TimelineScreen(
            snapshot: snapshot,
            now: clock.now,
            timeZone: clock.timeZone,
            capture: capture,
            reminderLanding: reminderLanding,
            noteReminderLanded: noteReminderLanded,
            quickStart: quickStart,
            noteQuickStarted: noteQuickStarted,
            requestNotificationPermission: requestNotificationPermission,
            prepareWeightEntry: prepareWeightEntry,
            performEdit: performEdit,
            accountActions: accountActions,
            paywallActions: paywallActions,
            mealActions: mealActions,
            composerDraft: composerDraft,
            goalSetupFlow: GoalSetupNoticeCard.Flow(
                goalSetup.flow, on: .timeline, openedOn: goalSetup.place),
            goalScreenGoalSetupFlow: GoalSetupNoticeCard.Flow(
                goalSetup.flow, on: .goalScreen, openedOn: goalSetup.place),
            openGoalSetupFlow: goalSetup.open(from:on:)
        )
        .task(id: cachedMeals.map(\.mealId)) {
            await readMealsRecordedHere()
        }
    }

    @Query private var cachedRecords: [CachedWeightRecord]
    @Query private var syncStates: [CachedSyncState]
    @Query private var cachedMeals: [CachedMeal]
    @Query private var cachedEstimationStatuses: [CachedMealEstimationStatus]
    @Query private var cachedMealFeedbacks: [CachedMealFeedback]
    @Query private var cachedAmountQuestions: [CachedAmountQuestion]
    @Query private var cachedMissingMealQuestions: [CachedMissingMealQuestion]
    @Query private var cachedAccountSettings: [CachedAccountSettings]
    @Query private var cachedPersonalNotes: [CachedPersonalNote]
    @Query private var cachedPersonalNoteReadings: [CachedPersonalNoteReading]
    @Query private var cachedDishes: [CachedDish]
    @Query private var cachedDishEstimationStatuses: [CachedDishEstimationStatus]
    @Query private var cachedIngredients: [CachedIngredient]
    @Query private var cachedNotices: [CachedNotice]
    @Query private var cachedGoals: [CachedGoal]
    @Query private var cachedDailyGuides: [CachedDailyGuide]
    @Query private var cachedWeeklyReviews: [CachedWeeklyReview]
    @Query private var cachedExpenditureEstimates: [CachedExpenditureEstimate]
    @Query private var cachedWeightTrendDays: [CachedWeightTrendDay]
    @Query private var cachedSentTexts: [CachedSentText]
    @Query private var cachedSentTextStatuses: [CachedSentTextStatus]
    @Query private var cachedAiUtterances: [CachedAiUtterance]
    @Query private var cachedSubscriptionStatuses: [CachedSubscriptionStatus]
    @Query private var cachedUsualDishes: [CachedUsualDishes]
    @Query private var cachedUsualWeighingTimes: [CachedUsualWeighingTime]
    @State private var mealsRecordedHere: Set<UUID> = []

    private var snapshot: TimelineSnapshot {
        let timeline = timelineRecords
        return TimelineSnapshot(
            weightRecords: cachedRecords.compactMap { $0.weightRecord() },
            weightTrend: CachedWeightTrendDay.weightTrend(of: cachedWeightTrendDays),
            initialPull: initialPull,
            rejectedLines: rejectedLines,
            meals: timeline.mealCards(
                recordedOnThisDevice: mealsRecordedHere,
                unsentDishWrites: pendingAppearance.unsentDishWrites),
            usualDishes: cachedUsualDishes.first?.usualDishes(),
            notices: cachedNotices.compactMap { $0.notice() },
            usualWeighingTime: cachedUsualWeighingTimes.first?.usualWeighingTime(),
            goals: cachedGoals.compactMap { $0.goal() },
            dailyGuides: cachedDailyGuides.compactMap { $0.dailyGuide() },
            weeklyReviews: cachedWeeklyReviews.compactMap { $0.record() },
            expenditureEstimates: cachedExpenditureEstimates.compactMap {
                $0.expenditureEstimate()
            },
            subscriptionStatus: cachedSubscriptionStatuses.first?.subscriptionStatus(),
            undelivered: pendingAppearance.undelivered,
            conversation: timeline.conversation(streams: replyStreams),
            mealFeedbacks: cachedMealFeedbacks.map { $0.mealFeedback() },
            showsMealFeedback: cachedAccountSettings.first?.showsMealFeedback,
            amountQuestions: cachedAmountQuestions.map { $0.amountQuestion() },
            missingMealQuestions: cachedMissingMealQuestions.compactMap { $0.record() },
            personalNoteReadings: cachedPersonalNoteReadings.map { $0.personalNoteReading() },
            personalNotes: cachedPersonalNotes.map { $0.personalNote() },
            remembering: RememberingSetting(cachedAccountSettings.first?.accountSettings()),
            mealReminderGuide: MealReminderGuide(
                firstNotifiedAt: firstMealReminderAt,
                settings: cachedAccountSettings.first?.accountSettings(),
                timeZone: clock.timeZone()),
            today: clock.today(), now: clock.now(), timeZone: clock.timeZone())
    }

    private var initialPull: TimelineSnapshot.InitialPull {
        guard let state = syncStates.first, state.hasCompletedInitialPull else {
            return .inProgress
        }
        return .completed(startedDay: state.startedOn.flatMap(CalendarDay.init(yearMonthDay:)))
    }

    private var timelineRecords: TimelineRecords {
        TimelineRecords(
            meals: cachedMeals.compactMap { $0.meal() },
            mealEstimationStatuses: cachedEstimationStatuses.compactMap { $0.record() },
            dishes: cachedDishes.map { $0.dish() },
            dishEstimationStatuses: cachedDishEstimationStatuses.compactMap { $0.record() },
            ingredients: cachedIngredients.compactMap { $0.ingredient() },
            sentTexts: cachedSentTexts.compactMap { $0.sentText() },
            sentTextStatuses: cachedSentTextStatuses.compactMap { $0.record() },
            replies: cachedAiUtterances.map { $0.aiUtterance() })
    }

    private func readMealsRecordedHere() async {
        var recordedHere: Set<UUID> = []
        for mealId in cachedMeals.map(\.mealId) {
            if await holdsMealOriginals(mealId) {
                recordedHere.insert(mealId)
            }
        }
        mealsRecordedHere = recordedHere
    }
}
