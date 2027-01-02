import Foundation
import NuToriCore
import SwiftUI

struct TimelineScreenContainer: View {
    let cache: TimelineCache
    let clock: DeviceClock
    let rejectedLines: [RejectedLine]
    let pendingAppearance: PendingAppearance
    let capture: (ClientUsageEvent) async -> Void
    let reminderLanding: ReminderLanding?
    let noteReminderLanded: () -> Void
    let quickStart: QuickStart?
    let reminderHistory: ReminderHistory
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
        if let records = cache.records {
            timeline(of: records)
        } else {
            Color(.systemGroupedBackground)
                .ignoresSafeArea()
        }
    }

    @State private var mealsRecordedHere: Set<UUID> = []
    @State private var mealCards = LatestMealCards()

    private func timeline(of records: TimelineCacheRecords) -> some View {
        TimelineScreen(
            snapshot: snapshot(of: records),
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
            goalEase: GoalEaseInteraction(goalSetup),
            openGoalSetupFlow: goalSetup.open(from:on:)
        )
        .task(id: records.meals.map(\.id)) {
            await readMealsRecordedHere(among: records.meals)
        }
    }

    private func snapshot(of records: TimelineCacheRecords) -> TimelineSnapshot {
        let timeline = records.timelineRecords
        return TimelineSnapshot(
            weightRecords: records.weightRecords,
            weightTrend: records.weightTrend,
            initialPull: records.initialPull,
            rejectedLines: rejectedLines,
            meals: mealCards.cards(
                of: records, recordedOnThisDevice: mealsRecordedHere,
                unsentDishWrites: pendingAppearance.unsentDishWrites),
            usualDishes: records.usualDishes,
            notices: records.notices,
            usualWeighingTime: records.usualWeighingTime,
            goals: records.goals,
            dailyGuides: records.dailyGuides,
            weeklyReviews: records.weeklyReviews,
            expenditureEstimates: records.expenditureEstimates,
            subscriptionStatus: records.subscriptionStatus,
            undelivered: pendingAppearance.undelivered,
            conversation: timeline.conversation(streams: replyStreams),
            mealFeedbacks: records.mealFeedbacks,
            showsMealFeedback: records.accountSettings?.showsMealFeedback,
            amountQuestions: records.amountQuestions,
            missingMealQuestions: records.missingMealQuestions,
            personalNoteReadings: records.personalNoteReadings,
            personalNotes: records.personalNotes,
            remembering: RememberingSetting(records.accountSettings),
            reminderGuides: ReminderGuide.guides(
                history: reminderHistory,
                settings: records.accountSettings,
                timeZone: clock.timeZone()),
            today: clock.today(), now: clock.now(), timeZone: clock.timeZone())
    }

    private func readMealsRecordedHere(among meals: [Meal]) async {
        var recordedHere: Set<UUID> = []
        for meal in meals {
            if await holdsMealOriginals(meal.id) {
                recordedHere.insert(meal.id)
            }
        }
        mealsRecordedHere = recordedHere
    }
}
