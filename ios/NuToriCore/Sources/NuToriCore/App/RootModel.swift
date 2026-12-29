public import Foundation
public import Observation

@MainActor
@Observable
public final class RootModel {
    public private(set) var screen: Screen = .opening
    public private(set) var reminderLanding: ReminderLanding?
    public private(set) var quickStart: QuickStart?
    public private(set) var reminderHistory = ReminderHistory.empty
    public let clock: DeviceClock
    public let composerDraft: ComposerDraftKeeper
    public let goalSetup: GoalSetupSession
    public let subscriptionPurchases: SubscriptionPurchases
    public private(set) var pendingAppearance = PendingAppearance.none
    public private(set) var replyStreams: [UUID: ReplyStream] = [:]
    public private(set) var termsAgreementSheet: TermsAgreementSheet?
    public var rejectedLines: [RejectedLine] {
        guard case .accepting(let rejected) = rejectionAcceptance else { return [] }
        return rejected.lines
    }

    public init(
        accountSession: AccountSession,
        recordSync: RecordSync,
        reflector: RecordSyncReflector,
        health: HealthSyncSession,
        recordReminderWatch: RecordReminderWatch,
        composerDraft: ComposerDraftKeeper,
        goalSetup: GoalSetupSession,
        termsAgreement: TermsAgreementPrompt,
        subscriptionPurchases: SubscriptionPurchases,
        clock: DeviceClock
    ) {
        self.clock = clock
        self.subscriptionPurchases = subscriptionPurchases
        self.termsAgreement = termsAgreement
        self.composerDraft = composerDraft
        self.goalSetup = goalSetup
        self.accountSession = accountSession
        self.recordSync = recordSync
        self.health = health
        self.recordReminderWatch = recordReminderWatch
        reflector.onDestination = { [weak self] destination in
            self?.replaceScreen(with: destination)
        }
        reflector.onRejectedWrites = { [weak self] writes in
            self?.noteRejected(writes)
        }
        reflector.onReplacingRecord = { [weak self] recordId in
            self?.dropRejection(for: recordId)
        }
        reflector.onPendingAppearance = { [weak self] appearance in
            guard self?.pendingAppearance != appearance else { return }
            self?.pendingAppearance = appearance
        }
        reflector.onReplyStreams = { [weak self] streams in
            self?.replyStreams = streams
        }
    }

    public func open() async {
        do {
            let destination = try await accountSession.destinationOnOpen()
            if case .signIn = destination {
                await recordSync.cancelSync()
            }
            if screen == .opening {
                await restoreComposerDraft(showing: Screen(destination))
            }
            replaceScreen(with: destination)
        } catch is CancellationError {
            return
        } catch {
            await recordSync.cancelSync()
            replaceScreen(with: .signIn(.introduction))
        }
        await accountSession.beginObservationIfSignedIn()
        let tapWhileOpening: ReminderTap? =
            switch observationStart {
            case .pending(let tapWhileOpening): tapWhileOpening
            case .begun: nil
            }
        observationStart = .begun
        async let reminderOpened: Void = openFromReminderTappedWhileOpening(tapWhileOpening)
        async let termsAgreementAsked: Void = askTermsAgreementIfShowingTimeline()
        async let unfinishedTransactionsReported: Void =
            reportUnfinishedTransactionsIfShowingTimeline()
        await syncIfShowingTimeline()
        await termsAgreementAsked
        await unfinishedTransactionsReported
        await reminderOpened
    }

    public func termsAgreementSheetPresented() async {
        await termsAgreement.sheetPresented()
    }

    public func agreeToTerms() async -> TermsAgreementPrompt.AgreeOutcome {
        guard let sheet = termsAgreementSheet else { return .agreed }
        let outcome = await termsAgreement.agree(to: sheet)
        if outcome == .agreed, termsAgreementSheet == sheet {
            termsAgreementSheet = nil
        }
        return outcome
    }

    public func openFromReminder(_ tap: ReminderTap) async {
        switch observationStart {
        case .pending:
            observationStart = .pending(tapWhileOpening: tap)
            return
        case .begun:
            break
        }
        switch tap {
        case .missedWeight(let noticeId):
            await openFromMissedWeightReminder(noticeId: noticeId)
        case .meal(let prompt):
            guard isShowingTimeline else { return }
            open(.mealWriting)
            await accountSession.capture(.mealReminderOpened(prompt))
        }
    }

    private func openFromMissedWeightReminder(noticeId: UUID) async {
        switch screen {
        case .loadingTimeline, .timeline:
            await recordSync.refreshRecordReminders(after: .reminderTapped)
            let hadNotice = await recordSync.hasNotice(id: noticeId)
            reminderLanding = hadNotice ? .notice(id: noticeId) : .timelineEnd
            await accountSession.capture(.missedWeightReminderOpened(hadNotice: hadNotice))
            Task {
                if await health.importChanges() {
                    await recordSync.refreshRecordReminders(after: .weightRecorded)
                }
            }
        case .opening, .signIn:
            return
        }
    }

    public func noteReminderLanded() {
        reminderLanding = nil
    }

    public func open(_ start: QuickStart) {
        switch screen {
        case .opening, .loadingTimeline, .timeline:
            quickStart = start
        case .signIn:
            return
        }
    }

    public func noteQuickStarted() {
        quickStart = nil
    }

    public func requestNotificationPermissionAfterRecorded() async {
        switch await recordReminderWatch.requestPermissionIfNotYetRequested() {
        case .granted:
            await accountSession.capture(.notificationPermissionRequested(granted: true))
        case .notGranted:
            await accountSession.capture(.notificationPermissionRequested(granted: false))
        case .alreadyRequested:
            return
        }
    }

    public func notificationPermission() async -> NotificationPermission {
        await recordReminderWatch.permission()
    }

    public func capture(_ event: ClientUsageEvent) async {
        await accountSession.capture(event)
    }

    // Apple ID の設定で連携を止めたあと、アプリを終了せずに戻った人にもサインインの画面を出す
    public func reopenIfSignedIn() async {
        switch screen {
        case .loadingTimeline, .timeline:
            await open()
        case .opening, .signIn:
            return
        }
    }

    @discardableResult
    public func perform(_ edit: UserEdit) async -> UserEdit.Outcome {
        let timeZone = clock.timeZone()
        guard case .written(let recordCount)? = try? await recordSync.perform(edit, in: timeZone)
        else { return .unwritten }
        let aftermath = edit.aftermath(in: timeZone)
        if let event = aftermath.usage.event(recordCount: recordCount) {
            await accountSession.capture(event)
        }
        if aftermath.recordsMeal {
            Task {
                await requestNotificationPermissionAfterRecorded()
                await health.requestNutritionAuthorizationAfterMealRecorded()
            }
        }
        return .written(recordCount: recordCount)
    }

    public func mealPhotoFile(mealId: UUID, photoId: UUID) async -> URL? {
        await recordSync.mealPhotos.photoFile(mealId: mealId, photoId: photoId)
    }

    public func holdsMealOriginals(_ mealId: UUID) async -> Bool {
        await recordSync.mealPhotos.holdsOriginals(ofMeal: mealId)
    }

    // ヘルスケアは返事をしないことがあるので、待つのは、初めての入力で許可を求めてヘルスケアの最新の値を初期値にするときだけにする
    public func prepareWeightEntry() async {
        guard await health.hasReadBefore() else {
            await health.requestAuthorizationOnFirstWeightEntry()
            await catchUpOnWeightEntry()
            return
        }
        Task { await catchUpOnWeightEntry() }
    }

    public func noteAppBackgrounded() {
        rejectionAcceptance = .ignoring
        recordSync.stopWaitingForNoticeTime()
        Task { await recordSync.stopFollowingReplies() }
    }

    public func followEstimationWhileClosed() async -> Task<Void, Never>? {
        await recordSync.followEstimationWhileClosed()
    }

    public func noteAppActive() {
        switch rejectionAcceptance {
        case .ignoring:
            rejectionAcceptance = .accepting(RejectedLines())
        case .accepting:
            break
        }
    }

    public func signedInAccountId() async -> String? {
        await accountSession.signedInAccountId()
    }

    public func turnOnUsageData() async {
        try? await recordSync.turnOnUsageData()
    }

    public func turnOffUsageData() async {
        try? await recordSync.turnOffUsageData()
    }

    public func deleteAccount() async -> AccountDeletionFailure? {
        let outcome: AccountSession.DeleteAccountOutcome
        do {
            outcome = try await accountSession.deleteAccount(
                stoppingSync: { [recordSync] in await recordSync.cancelSync() })
        } catch is CancellationError {
            return nil
        } catch {
            await recordSync.cancelSync()
            replaceScreen(with: .signIn(.introduction))
            return nil
        }
        switch outcome {
        case .deleted:
            replaceScreen(with: .signIn(.introduction))
            return nil
        case .signInRequired(let destination):
            replaceScreen(with: destination)
            return nil
        case .unreachable:
            return .unreachable
        case .retryLater:
            return .retryLater
        }
    }

    public func signOut() async {
        do {
            let destination = try await accountSession.signOut()
            await recordSync.cancelSync()
            replaceScreen(with: destination)
        } catch is CancellationError {
            return
        } catch {
            await recordSync.cancelSync()
            replaceScreen(with: .signIn(.signInAgain(hasPendingWrites: true)))
        }
    }

    public func hasPendingWrites() async -> Bool {
        (try? await accountSession.hasPendingWrites()) ?? true
    }

    public func accountDeletionGuide() async -> AccountDeletionGuide? {
        await AccountDeletionGuide.prepare(
            status: await recordSync.subscriptionStatus(), now: clock.now(),
            timeZone: clock.timeZone(), purchases: subscriptionPurchases)
    }

    public func rereadAccountDeletionGuide(_ guide: AccountDeletionGuide) async
        -> AccountDeletionGuide
    {
        await guide.rereadingRenewal(purchases: subscriptionPurchases)
    }

    public func signIn(with result: AppleSignInResult) async {
        guard case .signIn(let prompt, _) = screen else { return }
        switch result {
        case .cancelled:
            screen = .signIn(prompt, .ready)
        case .failed:
            screen = .signIn(prompt, .failed(.other))
        case .authorized(let credential):
            screen = .signIn(prompt, .signingIn)
            await recordSync.cancelSync()
            let outcome = await signInOutcomeScreen(prompt: prompt, credential: credential)
            await restoreComposerDraft(showing: outcome)
            screen = outcome
            await accountSession.beginObservationIfSignedIn()
            await syncIfShowingTimeline()
        }
    }

    public enum Screen: Equatable, Sendable {
        case opening
        case signIn(SignInDestination.Prompt, SignInStatus)
        case loadingTimeline
        case timeline

        public init(_ destination: SignInDestination) {
            switch destination {
            case .signIn(let prompt): self = .signIn(prompt, .ready)
            case .loadingTimeline: self = .loadingTimeline
            case .timeline: self = .timeline
            }
        }
    }

    private let accountSession: AccountSession
    private let recordSync: RecordSync
    private let health: HealthSyncSession
    private let recordReminderWatch: RecordReminderWatch
    private let termsAgreement: TermsAgreementPrompt
    private var observationStart = ObservationStart.pending(tapWhileOpening: nil)
    private var rejectionAcceptance = RejectionAcceptance.accepting(RejectedLines())

    private enum ObservationStart {
        case pending(tapWhileOpening: ReminderTap?)
        case begun
    }

    private enum RejectionAcceptance {
        case accepting(RejectedLines)
        case ignoring
    }

    private func replaceScreen(with destination: SignInDestination) {
        switch destination {
        case .signIn:
            discardRejectedLines()
            goalSetup.discard()
            recordSync.stopWaitingForNoticeTime()
            Task { [recordSync] in await recordSync.stopFollowingReplies() }
            Task { [recordSync] in await recordSync.withdrawTodayGlance() }
            Task { [recordReminderWatch] in await recordReminderWatch.removeAll() }
            termsAgreementSheet = nil
            quickStart = nil
            reminderHistory = .empty
        case .loadingTimeline, .timeline:
            break
        }
        screen = Screen(destination)
    }

    // アカウントが替わると置き場の下書きは消えているので、手元の下書きも置き場に合わせる
    private func restoreComposerDraft(showing next: Screen) async {
        switch next {
        case .loadingTimeline, .timeline: await composerDraft.restore()
        case .opening, .signIn: break
        }
    }

    private func openFromReminderTappedWhileOpening(_ tap: ReminderTap?) async {
        guard let tap else { return }
        await openFromReminder(tap)
    }

    private func dropRejection(for recordId: UUID) {
        switch rejectionAcceptance {
        case .ignoring:
            break
        case .accepting(var rejected):
            rejected.remove(recordId: recordId)
            rejectionAcceptance = .accepting(rejected)
        }
    }

    private func discardRejectedLines() {
        switch rejectionAcceptance {
        case .ignoring:
            rejectionAcceptance = .accepting(RejectedLines())
        case .accepting(var rejected):
            rejected.removeAll()
            rejectionAcceptance = .accepting(rejected)
        }
    }

    private func noteRejected(_ writes: [RejectedWrite]) {
        switch rejectionAcceptance {
        case .ignoring:
            break
        case .accepting(var rejected):
            rejected.add(writes)
            rejectionAcceptance = .accepting(rejected)
        }
    }

    private func askTermsAgreementIfShowingTimeline() async {
        guard termsAgreementSheet == nil, isShowingTimeline else { return }
        let sheet = await termsAgreement.sheetOnOpen()
        guard termsAgreementSheet == nil, isShowingTimeline else { return }
        termsAgreementSheet = sheet
    }

    private func reportUnfinishedTransactionsIfShowingTimeline() async {
        guard isShowingTimeline else { return }
        await subscriptionPurchases.reportUnfinishedTransactions()
    }

    private var isShowingTimeline: Bool {
        switch screen {
        case .loadingTimeline, .timeline: true
        case .opening, .signIn: false
        }
    }

    private func syncIfShowingTimeline() async {
        switch screen {
        case .loadingTimeline, .timeline:
            reminderHistory = await recordReminderWatch.noteAppOpened()
            await recordSync.resendPendingPhotos()
            _ = try? await recordSync.sync()
            Task {
                await health.catchUpAfterTimelineSync { _ = try await self.recordSync.sync() }
            }
            await recordSync.followEstimationAfterOpening()
            recordSync.startWaitingForNoticeTime()
        case .opening, .signIn:
            return
        }
    }

    private func catchUpOnWeightEntry() async {
        await health.catchUpOnWeightEntry()
        await recordSync.refreshRecordReminders(after: .weightEntryOpening)
    }

    private func signInOutcomeScreen(
        prompt: SignInDestination.Prompt,
        credential: AppleSignInCredential
    ) async -> Screen {
        do {
            switch try await accountSession.signIn(with: credential) {
            case .signedIn(let destination): return Screen(destination)
            case .failed(let reason): return .signIn(prompt, .failed(reason))
            }
        } catch {
            return .signIn(prompt, .failed(.other))
        }
    }
}
