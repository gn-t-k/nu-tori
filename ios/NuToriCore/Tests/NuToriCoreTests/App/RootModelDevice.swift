import Foundation
import HTTPTypes
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import OpenAPIRuntime
import Testing

@MainActor
struct RootModelDevice {
    nonisolated static let tokyo = TimeZone(identifier: "Asia/Tokyo")!

    let clock: SteppingClock
    let store: SyncBoxMock<RecordCacheMock>
    let analytics: AnalyticsSessionMock
    let log: CallLog
    let reflector: RecordSyncReflector
    let todayGlances: PublishedTodayGlances
    let mealPhotos: MealPhotos
    let model: RootModel
    let madeGoalSetupFlows: Tally

    init(
        scenario: FakeSyncServer.Scenario = .init(records: [], startedOn: "2026-09-22"),
        termsAgreementRequired: Bool = false,
        healthStore: HealthStoreMock = .unresponsive(),
        healthState: HealthSyncState = .initial,
        reminderCenter: RecordReminderCenterMock = .ok(),
        reminderHistory: ReminderHistoryStoreMock = .ok(),
        probe: FakeSyncServerProbe? = nil,
        accountId: String = FakeSyncServer.accountId,
        appleCredentials: AppleCredentialCheckerMock = .ok(),
        keychain: SessionKeychainMock = .ok(token: FakeSyncServer.sessionToken),
        hasCompletedInitialPull: Bool = true,
        seed: (RecordCacheMock) throws -> Void = { _ in },
        syncNow: (@Sendable () -> Date)? = nil
    ) throws {
        let clock = SteppingClock()
        let kinds = RecordKindRegistry<RecordCacheMock>.ok()
        let now = try Date("2026-09-22T07:00:00+09:00", strategy: .iso8601)
        let cache = RecordCacheMock()
        cache.goalCache.upsert(try .maintaining())
        cache.accountSettingsCache.write(.fixture(sendsUsageData: true))
        try seed(cache)
        let store = SyncBoxMock(
            kinds: kinds, cache: cache,
            state: SyncState(
                afterSequence: 0, hasCompletedInitialPull: hasCompletedInitialPull,
                readableKinds: kinds.names, startedOn: scenario.startedOn, awaitedHistory: nil,
                completeFrom: nil),
            healthState: healthState)
        let client = NuToriAPIClient(
            serverURL: try #require(URL(string: "https://api.example")),
            transport: RootModelServer(
                sync: probe ?? FakeSyncServerProbe.passing(scenario, clock: clock),
                terms: .termsAgreement(
                    agreementRequired: termsAgreementRequired, termsVersion: "1")),
            appBuildGate: .sample,
            sessionToken: { FakeSyncServer.sessionToken }
        )
        let log = CallLog()
        let analytics = AnalyticsSessionMock.ok(log: log)
        let errorReporting = ErrorReportingSessionMock.ok()
        let mealPhotos = MealPhotos.fixture()
        self.mealPhotos = mealPhotos
        let healthEngine = HealthSyncEngine.fixture(
            healthStore: healthStore, store: store, now: { now })
        let health = HealthSyncSession(
            engine: healthEngine,
            store: healthStore,
            startBackgroundDelivery: { _ in })
        let account = SignedInAccount(
            accountId: accountId, appleUserId: "apple-user-1")
        let accountSession = AccountSession(
            client: client,
            keychain: keychain,
            deviceStore: SignInDeviceStoreMock.ok(account: account),
            syncStore: store,
            appleCredentials: appleCredentials,
            backgroundTransfers: BackgroundTransferStoreMock.ok(),
            healthAnchors: HealthAnchorStoreMock.ok(),
            analytics: analytics,
            errorReporting: errorReporting,
            timeZone: { Self.tokyo },
            analyticsFlushTimeout: .milliseconds(50)
        )
        let recordReminderWatch = RecordReminderWatch(
            cache: store,
            center: reminderCenter,
            history: reminderHistory,
            timeZone: { Self.tokyo },
            now: { now },
            errorReporting: errorReporting
        )
        let reflector = RecordSyncReflector()
        let todayGlances = PublishedTodayGlances()
        let recordSync = RecordSync(
            store: store,
            engines: SyncEngineSourceMock.ok(accountId: account.accountId, keychain: keychain) {
                accountId in
                SyncEngine(
                    store: store,
                    client: client,
                    accountId: accountId,
                    device: SyncDevice(deviceId: UUID(), appVersion: "1.0.0", osVersion: "26.0"),
                    timeZone: { Self.tokyo },
                    now: { now },
                    readableKinds: kinds.names,
                    errorReporting: errorReporting,
                    weightHealthExport: healthEngine,
                    nutritionHealthExport: healthEngine,
                    mealPhotos: mealPhotos
                )
            },
            clock: RecordSyncClock(
                now: syncNow ?? { now }, timeZone: { Self.tokyo }, monotonicNow: clock.now,
                wait: clock.wait),
            watchReply: { try await client.watchReply(sentTextId: $0) },
            reflection: reflector,
            accountSession: accountSession,
            recordReminderWatch: recordReminderWatch,
            goalSetupNoticeKeeper: GoalSetupNoticeKeeper(
                cache: store, timeZone: { Self.tokyo }, now: { now },
                errorReporting: errorReporting),
            mealPhotos: mealPhotos,
            errorReporting: errorReporting,
            importHealthChanges: { false },
            takeStoreRecoveries: { [] },
            publishTodayGlance: { todayGlances.publish($0) }
        )
        let madeGoalSetupFlows = Tally()
        let deviceClock = DeviceClock(now: { now }, timeZone: { Self.tokyo })
        self.clock = clock
        self.store = store
        self.analytics = analytics
        self.log = log
        self.reflector = reflector
        self.todayGlances = todayGlances
        self.madeGoalSetupFlows = madeGoalSetupFlows
        model = RootModel(
            accountSession: accountSession,
            recordSync: recordSync,
            reflector: reflector,
            health: health,
            recordReminderWatch: recordReminderWatch,
            composerDraft: ComposerDraftKeeper(
                photos: mealPhotos, isRecorded: { await recordSync.hasMeal(id: $0) },
                errorReporting: errorReporting, now: { .addedAt }),
            goalSetup: GoalSetupSession(
                today: deviceClock.today,
                start: { try await recordSync.goalSetupStart(today: $0) },
                makeFlow: { start in
                    madeGoalSetupFlows.add()
                    return GoalSetupFlowHarness(start: start, answers: [:]).flow
                },
                ease: GoalEaseFlowHarness().flow),
            termsAgreement: TermsAgreementPrompt(client: client, analytics: analytics),
            subscriptionPurchases: .fixture(store: .ok(), transport: .ok(status: .notFound)),
            clock: deviceClock
        )
    }

    func reject(_ record: RejectedWrite.Record) async {
        await reflector.writesRejected([
            RejectedWrite(writeId: UUID(), reason: .outOfRange, record: record)
        ])
    }
}

private struct RootModelServer: ClientTransport {
    let sync: FakeSyncServerProbe
    let terms: ClientTransportMock

    func send(
        _ request: HTTPRequest, body: HTTPBody?, baseURL: URL, operationID: String
    ) async throws -> (HTTPResponse, HTTPBody?) {
        if request.path?.hasPrefix("/v1/terms-agreement") == true {
            return try await terms.send(
                request, body: body, baseURL: baseURL, operationID: operationID)
        }
        return try await sync.send(
            request, body: body, baseURL: baseURL, operationID: operationID)
    }
}
