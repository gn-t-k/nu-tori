import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

struct RecordSyncDevice {
    static let startedOn = "2026-09-22"

    let clock: SteppingClock
    let server: FakeSyncServerProbe
    let store: SyncBoxMock<RecordCacheMock>
    let reflection: RecordSyncReflectionMock
    let photoUploader: MealPhotoUploaderMock
    let todayGlances: PublishedTodayGlances
    let recordSync: RecordSync

    init(
        clock: SteppingClock, server: FakeSyncServerProbe, goals: [Goal],
        stateBeforeUpdate: (afterSequence: Int, readableKinds: Set<RecordKindName>)? = nil,
        mealPhotos suppliedMealPhotos: MealPhotos? = nil,
        watchReply: (
            @Sendable (_ sentTextId: UUID) async throws -> NuToriAPIClient.WatchReplyResult
        )? = nil,
        importHealthChanges: @escaping @Sendable () async -> Bool = { false }
    ) throws {
        let kinds = RecordKindRegistry<RecordCacheMock>.ok()
        let tokyo = try #require(TimeZone(identifier: "Asia/Tokyo"))
        let now = try Date("2026-09-22T07:00:00+09:00", strategy: .iso8601)
        let cache = RecordCacheMock()
        for goal in goals {
            cache.goalCache.upsert(goal)
        }
        let store = SyncBoxMock(
            kinds: kinds, cache: cache,
            state: SyncState(
                afterSequence: stateBeforeUpdate?.afterSequence ?? 0,
                hasCompletedInitialPull: true,
                readableKinds: stateBeforeUpdate?.readableKinds ?? kinds.names,
                startedOn: Self.startedOn, awaitedHistory: nil, completeFrom: nil))
        let client = NuToriAPIClient(
            serverURL: try #require(URL(string: "https://api.example")),
            transport: server,
            appBuildGate: .sample,
            sessionToken: { FakeSyncServer.sessionToken }
        )
        let errorReporting = ErrorReportingSessionMock.ok()
        let photoUploader = MealPhotoUploaderMock.ok()
        let mealPhotos = suppliedMealPhotos ?? .fixture(uploader: photoUploader)
        let weightHealthExport = WeightHealthExportMock.unresponsive()
        let reflection = RecordSyncReflectionMock.ok()
        let todayGlances = PublishedTodayGlances()
        let account = SignedInAccount(
            accountId: FakeSyncServer.accountId, appleUserId: "apple-user-1")
        self.clock = clock
        self.server = server
        self.store = store
        self.reflection = reflection
        self.photoUploader = photoUploader
        self.todayGlances = todayGlances
        recordSync = RecordSync(
            store: store,
            engines: SyncEngineSourceMock.ok(
                accountId: account.accountId,
                keychain: .ok(token: FakeSyncServer.sessionToken)
            ) { accountId in
                SyncEngine(
                    store: store,
                    client: client,
                    accountId: accountId,
                    device: SyncDevice(
                        deviceId: UUID(), appVersion: "1.0.0", osVersion: "26.0"),
                    timeZone: { tokyo },
                    now: { now },
                    readableKinds: kinds.names,
                    errorReporting: errorReporting,
                    weightHealthExport: weightHealthExport,
                    nutritionHealthExport: NutritionHealthExportMock.unresponsive(),
                    mealPhotos: mealPhotos
                )
            },
            clock: RecordSyncClock(
                now: { now }, timeZone: { tokyo }, monotonicNow: clock.now, wait: clock.wait),
            watchReply: watchReply ?? { try await client.watchReply(sentTextId: $0) },
            reflection: reflection,
            accountSession: AccountDevice(
                log: CallLog(),
                keychain: .ok(token: FakeSyncServer.sessionToken),
                deviceStore: .ok(account: account),
                syncStore: store,
                appleCredentials: .ok(),
                backgroundTransfers: .ok(),
                healthAnchors: .ok(),
                analytics: .ok(log: CallLog()),
                errorReporting: errorReporting
            ).session(),
            recordReminderWatch: RecordReminderWatch(
                cache: store,
                center: RecordReminderCenterMock.ok(),
                history: ReminderHistoryStoreMock.ok(),
                timeZone: { tokyo },
                now: { now },
                errorReporting: errorReporting
            ),
            goalSetupNoticeKeeper: GoalSetupNoticeKeeper(
                cache: store,
                timeZone: { tokyo },
                now: { now },
                errorReporting: errorReporting
            ),
            mealPhotos: mealPhotos,
            errorReporting: errorReporting,
            importHealthChanges: importHealthChanges,
            takeStoreRecoveries: { [] },
            publishTodayGlance: { todayGlances.publish($0) }
        )
    }

    func advance(by duration: Duration, untilFinishedSyncs count: Int) async {
        await clock.advance(by: duration)
        await reflection.finishedSyncs.reaches(count)
    }
}
