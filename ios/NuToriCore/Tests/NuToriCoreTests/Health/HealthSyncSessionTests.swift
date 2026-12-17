import Foundation
import NuToriCore
import NuToriTestSupport
import Testing

@Suite("ヘルスケアの見張りの登録")
@MainActor
struct HealthSyncSessionTests {
    @Suite("許可を求め終えているとき")
    @MainActor
    struct AlreadyRequested {
        let starts: Tally
        let session: HealthSyncSession

        init() throws {
            starts = Tally()
            session = try makeSession(requestStatus: .alreadyRequested, starts: starts)
        }

        @Test("起動しただけで、見張りを登録すること")
        func startsOnLaunch() async {
            await session.startDeliveryIfNeeded()

            #expect(starts.count == 1)
        }

        @Suite("起動で登録したあと")
        @MainActor
        struct StartedOnLaunch {
            let starts: Tally
            let session: HealthSyncSession

            init() async throws {
                starts = Tally()
                session = try makeSession(requestStatus: .alreadyRequested, starts: starts)
                await session.startDeliveryIfNeeded()
            }

            @Test("画面を開いても、二重に登録しないこと")
            func doesNotStartTwiceAfterTimelineSync() async {
                await session.catchUpAfterTimelineSync {}

                #expect(starts.count == 1)
            }
        }
    }

    @Suite("許可をまだ求めていないとき")
    @MainActor
    struct NotYetRequested {
        let starts: Tally
        let session: HealthSyncSession

        init() throws {
            starts = Tally()
            session = try makeSession(requestStatus: .notYetRequested, starts: starts)
        }

        @Test("起動しただけでは、見張りを登録しないこと")
        func doesNotStartOnLaunch() async {
            await session.startDeliveryIfNeeded()

            #expect(starts.count == 0)
        }
    }
}

@Suite("タイムラインの同期のあとの、ヘルスケアの取り込み")
@MainActor
struct HealthSyncSessionAfterTimelineSyncTests {
    @Suite("許可を求め終えていて、ヘルスケアに新しい体重があるとき")
    @MainActor
    struct NewWeight {
        let store: SyncBoxMock<RecordCacheMock>
        let session: HealthSyncSession

        init() throws {
            store = try .ok(state: .fixture(hasCompletedInitialPull: true))
            session = try makeSession(
                healthStore: .ok(
                    changes: .fixture(weights: [
                        .fixture(sampleId: "00000000-0000-4000-8000-0000000000c1")
                    ])),
                store: store, starts: Tally())
        }

        @Test("取り込んだ体重を送るために、もう一度同期すること")
        func syncsImported() async {
            let syncs = Tally()

            await session.catchUpAfterTimelineSync { syncs.add() }

            #expect(store.pendingWeightRecords.count == 1)
            #expect(syncs.count == 1)
        }
    }

    @Suite("許可を求め終えていて、ヘルスケアに新しいものが無いとき")
    @MainActor
    struct NothingNew {
        let session: HealthSyncSession

        init() throws {
            session = try makeSession(requestStatus: .alreadyRequested, starts: Tally())
        }

        @Test("同期し直さないこと")
        func doesNotSyncAgain() async {
            let syncs = Tally()

            await session.catchUpAfterTimelineSync { syncs.add() }

            #expect(syncs.count == 0)
        }
    }
}

@Suite("体重の入力を開く直前の、ヘルスケアの読み取り")
@MainActor
struct HealthSyncSessionFirstWeightEntryTests {
    @Suite("許可を求め終えているとき")
    @MainActor
    struct AlreadyRequested {
        let healthStore: HealthStoreMock
        let session: HealthSyncSession

        init() throws {
            healthStore = .ok(requestStatus: .alreadyRequested)
            session = try makeSession(healthStore: healthStore, starts: Tally())
        }

        @Test("許可を求めずに、最新の値を読むこと")
        func reads() async {
            await session.requestAuthorizationOnFirstWeightEntry()
            await session.catchUpOnWeightEntry()

            #expect(healthStore.authorizationRequests == 0)
            #expect(healthStore.readRequests.count == 1)
        }
    }

    @Suite("まだ求めておらず、求めると求め終えた状態になるとき")
    @MainActor
    struct CompletesRequest {
        let healthStore: HealthStoreMock
        let session: HealthSyncSession

        init() throws {
            healthStore = .ok(requestStatus: .notYetRequested, completesRequest: true)
            session = try makeSession(healthStore: healthStore, starts: Tally())
        }

        @Test("許可を求めてから、最新の値を読むこと")
        func readsAfterRequest() async {
            await session.requestAuthorizationOnFirstWeightEntry()
            await session.catchUpOnWeightEntry()

            #expect(healthStore.authorizationRequests == 1)
            #expect(healthStore.readRequests.count == 1)
        }
    }

    /// 許可を聞く前に読むと、ヘルスケアが許可の未決定の失敗を返す
    @Suite("まだ求めておらず、求めても求め終えた状態にならないとき")
    @MainActor
    struct RequestNotCompleted {
        let healthStore: HealthStoreMock
        let session: HealthSyncSession

        init() throws {
            healthStore = .ok(requestStatus: .notYetRequested)
            session = try makeSession(healthStore: healthStore, starts: Tally())
        }

        @Test("許可を求めるが、値を読まないこと")
        func doesNotRead() async {
            await session.requestAuthorizationOnFirstWeightEntry()
            await session.catchUpOnWeightEntry()

            #expect(healthStore.authorizationRequests == 1)
            #expect(healthStore.readRequests.isEmpty)
        }
    }
}

@MainActor
private func makeSession(
    requestStatus: HealthAuthorizationRequestStatus, starts: Tally
) throws -> HealthSyncSession {
    try makeSession(healthStore: .ok(requestStatus: requestStatus), starts: starts)
}

@MainActor
private func makeSession(healthStore: HealthStoreMock, starts: Tally) throws -> HealthSyncSession {
    try makeSession(
        healthStore: healthStore, store: .ok(state: .fixture(hasCompletedInitialPull: true)),
        starts: starts)
}

@MainActor
private func makeSession(
    healthStore: HealthStoreMock, store: SyncBoxMock<RecordCacheMock>, starts: Tally
) -> HealthSyncSession {
    let session = HealthSyncSession(
        engine: .fixture(healthStore: healthStore, store: store),
        store: healthStore,
        startBackgroundDelivery: { _ in starts.add() }
    )
    session.bindWakeHandler {}
    return session
}
