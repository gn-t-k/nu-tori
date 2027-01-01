public import Foundation
public import NuToriAPI
import Synchronization

public actor RecordSync {
    public nonisolated let mealPhotos: MealPhotos

    public init(
        store: any SyncBox & RecordCacheReading,
        engines: any SyncEngineSource,
        clock: RecordSyncClock,
        watchReply: @escaping @Sendable (UUID) async throws -> NuToriAPIClient.WatchReplyResult,
        reflection: any RecordSyncReflection,
        accountSession: AccountSession,
        recordReminderWatch: RecordReminderWatch,
        goalSetupNoticeKeeper: GoalSetupNoticeKeeper,
        mealPhotos: MealPhotos,
        errorReporting: any ErrorReportingSession,
        importHealthChanges: @escaping @Sendable () async -> Bool,
        takeStoreRecoveries: @escaping @Sendable () -> [HandledFailure],
        publishTodayGlance: @escaping @Sendable (TodayGlance?) async -> Void
    ) {
        self.store = store
        self.engines = engines
        self.clock = clock
        self.watchReply = watchReply
        self.reflection = reflection
        self.accountSession = accountSession
        self.recordReminderWatch = recordReminderWatch
        self.goalSetupNoticeKeeper = goalSetupNoticeKeeper
        self.mealPhotos = mealPhotos
        self.errorReporting = errorReporting
        self.importHealthChanges = importHealthChanges
        self.takeStoreRecoveries = takeStoreRecoveries
        self.publishTodayGlance = publishTodayGlance
    }

    public func sync() async throws -> SyncResult? {
        try await syncRun.join { try await self.runSync() }
    }

    public func cancelSync() async {
        await syncRun.cancelAndWait()
        initialPullStartedAt = nil
    }

    public func refreshRecordReminders(after event: RecordReminderWatch.Event) async {
        guard await engines.hasSession(), await engines.signedInAccountId() != nil else { return }
        if await noteToRecordReminderWatch(after: event) {
            syncInBackground()
        }
    }

    public nonisolated func startWaitingForNoticeTime() {
        let replaced = noticeTimer.withLock { timer in
            defer { timer = .waiting(waitForNoticeTime()) }
            return timer
        }
        replaced.cancel()
    }

    public nonisolated func stopWaitingForNoticeTime() {
        let stopped = noticeTimer.withLock { timer in
            defer { timer = .stopped }
            return timer
        }
        stopped.cancel()
    }

    public func respondToGoalSetupNotice() async {
        guard await engines.hasSession(), await engines.signedInAccountId() != nil else { return }
        if await goalSetupNoticeKeeper.respondIfUnanswered() {
            syncInBackground()
        }
    }

    public func goalSetupStart(today: CalendarDay) async throws -> GoalSetupStart {
        GoalSetupStart(
            goals: try await store.goals(),
            hasWeightRecords: !(try await store.weightRecords()).isEmpty,
            startedOn: try await store.syncState()?.startedOn,
            today: today)
    }

    public func sendWeightRecordsForGoalSetup() async -> Bool {
        _ = await importHealthChanges()
        guard let result = try? await syncAfterInFlight(), result.ending == .finished,
            let entries = try? await store.pendingEntries()
        else { return false }
        return !entries.contains { $0.kind == .weightRecord }
    }

    public func recordWeight(kilograms: Double, at instant: Date, in timeZone: TimeZone)
        async throws
    {
        _ = try await perform(
            .saveWeight(.create(kilograms: kilograms, instant: instant, timeZone: timeZone)),
            in: timeZone)
    }

    public func applyGoalDecision(_ changes: [SyncChange]) async throws {
        try await applyOutOfSyncResponse(changes)
    }

    public func applySubscriptionTransactionReport(_ changes: [SyncChange]) async throws {
        try await applyOutOfSyncResponse(changes)
    }

    private func applyOutOfSyncResponse(_ changes: [SyncChange]) async throws {
        try await store.apply(SyncBoxResult(changes: changes))
    }

    public func hasNotice(id noticeId: UUID) async -> Bool {
        let notices = (try? await store.notices()) ?? []
        return notices.contains { $0.id == noticeId }
    }

    public func hasMeal(id mealId: UUID) async -> Bool {
        let meals = (try? await store.meals()) ?? []
        return meals.contains { $0.id == mealId }
    }

    public func subscriptionStatus() async -> SubscriptionStatus? {
        try? await store.subscriptionStatus()
    }

    public func followEstimationAfterSending() async {
        guard let result = try? await syncAfterInFlight(), result.ending == .finished else {
            return
        }
        followEstimationInBackground(startedAt: clock.monotonicNow())
    }

    public func followEstimationAfterOpening() {
        followingWhileClosed?.cancel()
        followingWhileClosed = nil
        followEstimationInBackground(startedAt: clock.monotonicNow())
    }

    public func followEstimationWhileClosed() async -> Task<Void, Never>? {
        let followUp = EstimationFollowUp.whileClosed(
            cache: store,
            isSending: { [store, mealPhotos, syncRun] in
                if await syncRun.isRunning { return true }
                if (try? await store.pendingEntries().isEmpty) == false { return true }
                return await mealPhotos.isUploading()
            },
            now: clock.monotonicNow, wait: clock.wait)
        guard (try? await followUp.hasAnythingToFollow()) == true else { return nil }
        let following = Task<Void, Never> { try? await followUp.run { try await self.sync() } }
        followingWhileClosed?.cancel()
        followingWhileClosed = following
        return following
    }

    public func resendPendingPhotos() async {
        guard await engines.hasSession() else { return }
        await mealPhotos.resendPendingUploads()
    }

    public func perform(_ edit: UserEdit, in timeZone: TimeZone) async throws -> UserEdit.Outcome {
        guard case .retryMealEstimation(let card) = edit else {
            return try await write(edit, in: timeZone)
        }
        guard retryingMealIds.insert(card.meal.id).inserted else { return .unwritten }
        defer { retryingMealIds.remove(card.meal.id) }
        return try await write(edit, in: timeZone)
    }

    private func write(_ edit: UserEdit, in timeZone: TimeZone) async throws -> UserEdit.Outcome {
        guard let engine = await engineIfSignedIn() else { return .unwritten }
        let aftermath = edit.aftermath(in: timeZone)
        if let recordId = aftermath.replacedRecordId {
            await reflection.recordReplacing(id: recordId)
        }
        let outcome = try await engine.apply(edit, in: timeZone)
        guard case .written = outcome else { return .unwritten }
        await publishFromPending(engine)
        switch aftermath.followUp {
        case .sync:
            _ = await noteToRecordReminderWatch(after: .recordsEdited)
            syncInBackground()
        case .weightRecorded:
            _ = await noteToRecordReminderWatch(after: .weightRecorded)
            syncInBackground()
        case .estimation:
            _ = await noteToRecordReminderWatch(after: .recordsEdited)
            Task { await self.followEstimationAfterSending() }
        case .replies:
            Task { await self.followRepliesAfterSending() }
        }
        return outcome
    }

    public func stopFollowingReplies() async {
        await replyWatches.stopAll()
    }

    public func withdrawTodayGlance() async {
        await publishTodayGlance(nil)
    }

    public func turnOnUsageData() async throws {
        guard let accountId = await engines.signedInAccountId() else { return }
        try await engines.engine(accountId: accountId).setSendsUsageData(true)
        await accountSession.beginObservationIfSignedIn()
        syncInBackground()
    }

    public func turnOffUsageData() async throws {
        guard let accountId = await engines.signedInAccountId() else { return }
        await accountSession.turnOffUsageData()
        do {
            try await engines.engine(accountId: accountId).setSendsUsageData(false)
        } catch {
            await accountSession.beginObservationIfSignedIn()
            throw error
        }
        syncInBackground()
    }

    public func importHealthAndSendPending() async throws {
        _ = try await sync()
        let imported = await importHealthChanges()
        await refreshRecordReminders(after: .healthImported)
        if imported {
            _ = try await syncAfterInFlight()
        }
    }

    public func refreshInBackground() async -> Bool {
        do {
            try await importHealthAndSendPending()
            return true
        } catch {
            return false
        }
    }

    private let store: any SyncBox & RecordCacheReading
    private let engines: any SyncEngineSource
    private let clock: RecordSyncClock
    private let watchReply: @Sendable (UUID) async throws -> NuToriAPIClient.WatchReplyResult
    private let reflection: any RecordSyncReflection
    private let accountSession: AccountSession
    private let recordReminderWatch: RecordReminderWatch
    private let goalSetupNoticeKeeper: GoalSetupNoticeKeeper
    private let errorReporting: any ErrorReportingSession
    private let importHealthChanges: @Sendable () async -> Bool
    private let takeStoreRecoveries: @Sendable () -> [HandledFailure]
    private let publishTodayGlance: @Sendable (TodayGlance?) async -> Void
    private var initialPullStartedAt: Date?
    private let syncRun = SharedRun<SyncResult?>()
    private var retryingMealIds: Set<UUID> = []
    private var isSendingIssuedGoalSetupNotice = false
    private var followingWhileClosed: Task<Void, Never>?
    private let noticeTimer = Mutex(NoticeTimer.stopped)
    private lazy var replyWatches = ReplyWatches(
        watch: watchReply,
        onStreams: { [reflection] streams in await reflection.replyStreamsChanged(streams) },
        onClosed: { [weak self] in await self?.syncAfterReplyWatchClosed() }
    )

    private enum NoticeTimer {
        case stopped
        case waiting(Task<Void, Never>)

        func cancel() {
            switch self {
            case .stopped:
                break
            case .waiting(let task):
                task.cancel()
            }
        }
    }

    private nonisolated func waitForNoticeTime() -> Task<Void, Never> {
        Task { [weak self, recordReminderWatch, clock] in
            guard let noticeTime = await recordReminderWatch.nextNoticeTime() else {
                return
            }
            do {
                try await clock.wait(
                    .seconds(max(0, noticeTime.timeIntervalSince(clock.now()))))
            } catch {
                return
            }
            await self?.refreshRecordReminders(after: .noticeTimeReached)
        }
    }

    private nonisolated func restartWaitingForNoticeTimeIfWaiting() {
        let replaced = noticeTimer.withLock { timer in
            switch timer {
            case .stopped:
                return NoticeTimer.stopped
            case .waiting:
                defer { timer = .waiting(waitForNoticeTime()) }
                return timer
            }
        }
        replaced.cancel()
    }

    private func engineIfSignedIn() async -> SyncEngine? {
        guard await engines.hasSession(), let accountId = await engines.signedInAccountId() else {
            return nil
        }
        return await engines.engine(accountId: accountId)
    }

    private func noteToRecordReminderWatch(
        after event: RecordReminderWatch.Event
    ) async -> Bool {
        let enqueued = await recordReminderWatch.refresh(after: event)
        restartWaitingForNoticeTimeIfWaiting()
        return enqueued
    }

    private func syncAfterReplyWatchClosed() async {
        _ = try? await syncAfterInFlight()
    }

    private func followRepliesAfterSending() async {
        guard let result = try? await syncAfterInFlight(), result.ending == .finished else {
            return
        }
        let sentAt = clock.monotonicNow()
        await followAwaitedReplies(sentAt: sentAt)
        followEstimationInBackground(startedAt: sentAt)
    }

    private func followAwaitedReplies(sentAt: ContinuousClock.Instant) async {
        guard let accountId = await engines.signedInAccountId() else { return }
        let engine = await engines.engine(accountId: accountId)
        let followUp = ReplyFollowUp(sentAt: sentAt, now: clock.monotonicNow, wait: clock.wait)
        try? await followUp.run(
            awaiting: { try await engine.sentTextsAwaitingResponse() },
            watching: { await self.replyWatches.connectedSentTextIds },
            sync: { try await self.sync() })
        Task { try? await followPersonalNoteReading() }
    }

    private func awaitsReplies() async -> Bool {
        guard let engine = await engineIfSignedIn() else { return false }
        return (try? await engine.sentTextsAwaitingResponse().isEmpty) == false
    }

    private func followPersonalNoteReading() async throws {
        let followUp = PersonalNoteReadingFollowUp(
            repliedAt: clock.monotonicNow(), cache: store, now: clock.monotonicNow,
            wait: clock.wait)
        try await followUp.run { try await self.sync() }
    }

    private func followReplies(_ engine: SyncEngine) async {
        guard let awaiting = try? await engine.sentTextsAwaitingResponse() else { return }
        await replyWatches.follow(awaiting: awaiting)
    }

    private func syncInBackground() {
        Task { _ = try? await self.syncAfterInFlight() }
    }

    private func followEstimationInBackground(startedAt: ContinuousClock.Instant) {
        let followUp = EstimationFollowUp.whileOpen(
            startedAt: startedAt, cache: store, now: clock.monotonicNow, wait: clock.wait)
        Task {
            try? await followUp.run { try await self.sync() }
            // 推定を待っていた写真が、会話と読み分けられて返事を待っていることがある
            if await awaitsReplies() {
                await followAwaitedReplies(sentAt: clock.monotonicNow())
            }
            try? await followMealFeedback()
        }
    }

    private func followMealFeedback() async throws {
        let followUp = MealFeedbackFollowUp(
            estimatedAt: clock.monotonicNow(), cache: store, date: clock.now,
            now: clock.monotonicNow, wait: clock.wait)
        try await followUp.run { try await self.sync() }
    }

    private func syncAfterInFlight() async throws -> SyncResult? {
        try await syncRun.startAfterCurrent { try await self.runSync() }
    }

    private func runSync() async throws -> SyncResult? {
        guard let engine = await engineIfSignedIn() else { return nil }
        for failure in takeStoreRecoveries() {
            await errorReporting.report(failure, cause: nil)
        }
        let sendsIssuedGoalSetupNotice = isSendingIssuedGoalSetupNotice
        isSendingIssuedGoalSetupNotice = false
        let completedBefore = try await store.syncState()?.hasCompletedInitialPull ?? false
        if !completedBefore, initialPullStartedAt == nil {
            initialPullStartedAt = clock.now()
        }
        let startedAt = initialPullStartedAt ?? clock.now()
        await publishFromPending(engine)
        _ = await noteToRecordReminderWatch(after: .syncStarting)
        let result: SyncResult
        do {
            result = try await engine.sync(beforeAwaitedHistory: {
                await self.publishFromPending(engine)
            })
            try Task.checkCancellation()
        } catch is CancellationError {
            throw CancellationError()
        } catch {
            await publishFromPending(engine)
            await accountSession.noteInitialPull(.unfinished)
            throw error
        }
        await publishFromPending(engine)
        let completedAfter = try await store.syncState()?.hasCompletedInitialPull ?? false
        await accountSession.noteInitialPull(
            AccountSession.initialPullNotice(
                completedBefore: completedBefore,
                completedAfter: completedAfter,
                ending: result.ending,
                startedAt: startedAt,
                endedAt: clock.now()
            )
        )
        if completedAfter {
            initialPullStartedAt = nil
        }
        if await isSignedIn() {
            _ = await noteToRecordReminderWatch(after: .synced)
        }
        if result.ending == .finished {
            if !sendsIssuedGoalSetupNotice, await goalSetupNoticeKeeper.issueIfNoGoal() {
                isSendingIssuedGoalSetupNotice = true
                syncInBackground()
            }
            await followReplies(engine)
        }
        if !result.rejectedWrites.isEmpty {
            await reflection.writesRejected(result.rejectedWrites)
        }
        await reflection.destinationChanged(try await accountSession.destination(afterSync: result))
        await publishCachedTodayGlance()
        return result
    }

    private func publishCachedTodayGlance() async {
        guard let glance = try? await cachedTodayGlance() else { return }
        await publishTodayGlance(await isSignedIn() ? glance : nil)
    }

    private func isSignedIn() async -> Bool {
        guard await engines.hasSession() else { return false }
        return await engines.signedInAccountId() != nil
    }

    private func cachedTodayGlance() async throws -> TodayGlance? {
        guard try await store.syncState()?.hasCompletedInitialPull == true else { return nil }
        return try await TodayGlance(
            reading: store, today: clock.today(),
            unsentDishWrites: UnsentDishWrite.byDishId(in: try await store.pendingEntries()))
    }

    private func publishFromPending(_ engine: SyncEngine) async {
        if let appearance = try? await engine.pendingAppearance() {
            await reflection.pendingAppearanceChanged(appearance)
        }
    }
}
