import Foundation
import HTTPTypes
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Synchronization
import Testing

extension SyncEngineTests {
    @Suite("サインインして、はじめて記録を取る")
    struct InitialPull {
        static let kinds: Set<RecordKindName> = [.meal, .sentText, .weightRecord]

        static func historyPage(nextBeforeSequence: Int?, completeFrom: String?) -> String {
            let next = nextBeforeSequence.map(String.init) ?? "null"
            let from = completeFrom.map { "\"\($0)\"" } ?? "null"
            return """
                {"changes":[],"nextBeforeSequence":\(next),"newestSequence":90,
                 "completeFrom":\(from),"startedOn":"2026-09-01"}
                """
        }

        static let lastChangesPage =
            #"{"changes":[],"hasMore":false,"nextAfterSequence":95,"startedOn":"2026-09-01"}"#

        static func mealPages(_ count: Int) -> [String] {
            (1...count).map { page in
                historyPage(
                    nextBeforeSequence: page == count ? nil : 80 - page,
                    completeFrom: page == count ? nil : "2026-09-\(30 - page)")
            }
        }

        static let weightPage = historyPage(nextBeforeSequence: nil, completeFrom: nil)

        @Suite("食事と会話が3ページあるとき")
        struct ThreeMealPages {
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine

            init() throws {
                store = try .ok()
                transport = .sync(
                    pullPages: [lastChangesPage], historyPages: [weightPage] + mealPages(3))
                engine = .fixture(store: store, transport: transport, readableKinds: kinds)
            }

            @Test("体重を先に、食事と会話をまとめて新しい順に取り、変更の続きを食事の前と最後に取ること")
            func pullsNewestFirst() async throws {
                _ = try await engine.sync()

                let mealKinds = ["meal", "sent_text"]
                #expect(
                    transport.historyQueries == [
                        .init(kinds: ["weight_record"], beforeSequence: nil),
                        .init(kinds: mealKinds, beforeSequence: nil),
                        .init(kinds: mealKinds, beforeSequence: "79"),
                        .init(kinds: mealKinds, beforeSequence: "78"),
                    ])
                #expect(try transport.pullQueries.map { $0["afterSequence"] } == ["90", "95"])
            }

            @Test("食事が届くごとにそろった日を広げ、全部取り終えるまで初回の取得を終えたとみなさないこと")
            func widensCompleteDays() async throws {
                _ = try await engine.sync()

                #expect(
                    store.appliedSyncStates.map(\.completeFrom) == [
                        nil, nil, "2026-09-29", "2026-09-28", "2026-09-28", "2026-09-28",
                    ])
                #expect(
                    store.appliedSyncStates.map(\.hasCompletedInitialPull)
                        == [false, false, false, false, false, true])
                #expect(store.state?.afterSequence == 95)
                #expect(store.state?.startedOn == "2026-09-01")
            }
        }

        @Suite("食事と会話が9ページあるとき")
        struct NineMealPages {
            @Test("途中では1・2・4・8ページめのあとにだけ画面に出し、最後に全部出すこと")
            func showsMoreAndMoreRarely() async throws {
                let store = try SyncBoxMock<RecordCacheMock>.ok()
                let engine = SyncEngine.fixture(
                    store: store,
                    transport: .sync(
                        pullPages: [lastChangesPage], historyPages: [weightPage] + mealPages(9)),
                    readableKinds: kinds)

                _ = try await engine.sync()

                let page = SyncBoxMock<RecordCacheMock>.Show.only([])
                let changes = SyncBoxMock<RecordCacheMock>.Show.only([.notice])
                #expect(
                    store.shows == [
                        page, .held, changes, .held, page, .held, page, .held, page, page, .held,
                        page, page, page, page, .held, page, .held, changes, .held,
                    ])
            }
        }

        @Suite("食事の2ページめで、つながらなかったとき")
        struct Interrupted {
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine

            init() throws {
                store = try .ok()
                transport = .sync(
                    pullPages: [lastChangesPage], historyPages: [weightPage] + mealPages(2),
                    historyStatuses: [.ok, .ok, .internalServerError, .ok])
                engine = .fixture(store: store, transport: transport, readableKinds: kinds)
            }

            @Test("そろった日を覚えて止まり、初回の取得を終えたとみなさないこと")
            func remembersCompleteDays() async throws {
                let result = try await engine.sync()

                #expect(result.ending == .stopped(.unavailable))
                #expect(store.state?.completeFrom == "2026-09-29")
                #expect(store.state?.hasCompletedInitialPull == false)
            }

            @Test("次の同期で、離れていたあいだの変更を先に取り、続きから取り終えること")
            func resumes() async throws {
                _ = try await engine.sync()
                let result = try await engine.sync()

                #expect(result.ending == .finished)
                #expect(
                    transport.historyQueries.map(\.beforeSequence) == [nil, nil, "79", "79"])
                #expect(
                    try transport.pullQueries.map { $0["afterSequence"] } == ["90", "95", "95"])
                #expect(store.state?.hasCompletedInitialPull == true)
            }
        }

        @Suite("記録がまだ1つも無く、食事を取りに行けなかったとき")
        struct EmptyAccountInterrupted {
            @Test("次の同期で、そのあいだに増えた記録を、はじめの番号から取りに行くこと")
            func pullsFromTheBeginning() async throws {
                let emptyPage = """
                    {"changes":[],"nextBeforeSequence":null,"newestSequence":0,
                     "completeFrom":null,"startedOn":null}
                    """
                let transport = ClientTransportMock.sync(
                    pullPages: [ClientTransportMock.emptyPage, lastChangesPage],
                    historyPages: [
                        emptyPage,
                        emptyPage.replacing(
                            "\"newestSequence\":0", with: "\"newestSequence\":3"),
                    ],
                    historyStatuses: [.ok, .internalServerError, .ok])
                let engine = SyncEngine.fixture(
                    store: try .ok(), transport: transport, readableKinds: kinds)

                _ = try await engine.sync()
                _ = try await engine.sync()

                #expect(
                    try transport.pullQueries.map { $0["afterSequence"] } == ["0", "0", "95"])
            }
        }

        @Suite("食事を取っているあいだに、体重を記録したとき")
        struct WrittenWhilePulling {
            @Test("食事を取り始める前に記録しても、取り終えるのを待たずに送ること")
            func pushesWriteAddedBeforeMeals() async throws {
                let store = try SyncBoxMock<RecordCacheMock>.ok()
                let record = try WeightRecord.manual(
                    72.4, at: "2026-09-24T07:12:00+09:00", in: "Asia/Tokyo")
                let writing = Mutex<PendingEntry?>(
                    try PendingWeightRecordWrite.creating(record).entry())
                let transport = ClientTransportMock.sync(
                    pullPages: [lastChangesPage], historyPages: [weightPage] + mealPages(3),
                    beforeAnswering: { request in
                        if request.path?.hasPrefix("/v1/sync/changes") == true,
                            let entry = writing.withLock({ $0.take() })
                        {
                            try await store.apply(SyncBoxResult(enqueuing: [entry]))
                        }
                    })

                _ = try await SyncEngine.fixture(
                    store: store, transport: transport, readableKinds: kinds
                ).sync()

                let paths = transport.requests.map {
                    String(($0.request.path ?? "").prefix { $0 != "?" })
                }
                #expect(
                    paths.prefix(4) == [
                        "/v1/sync/history", "/v1/sync/changes", "/v1/sync/history",
                        "/v1/sync/writes",
                    ])
                #expect(store.entries.isEmpty)
            }

            @Test("送り終えた記録が残っていないことを、続きを取りに行く前に知らせること")
            func tellsBeforePullingRest() async throws {
                let store = try SyncBoxMock<RecordCacheMock>.ok()
                let record = try WeightRecord.manual(
                    72.4, at: "2026-09-24T07:12:00+09:00", in: "Asia/Tokyo")
                let writing = Mutex<PendingEntry?>(
                    try PendingWeightRecordWrite.creating(record).entry())
                let transport = ClientTransportMock.sync(
                    pullPages: [lastChangesPage], historyPages: [weightPage] + mealPages(3),
                    beforeAnswering: { request in
                        if request.path?.contains("beforeSequence=79") == true,
                            let entry = writing.withLock({ $0.take() })
                        {
                            try await store.apply(SyncBoxResult(enqueuing: [entry]))
                        }
                    })
                let told = Mutex<[String]>([])

                _ = try await SyncEngine.fixture(
                    store: store, transport: transport, readableKinds: kinds
                ).sync(beforeAwaitedHistory: {
                    told.withLock {
                        $0.append(
                            "history \(transport.historyQueries.count) pending \(store.entries.count)"
                        )
                    }
                })

                #expect(
                    told.withLock { $0 } == ["history 1 pending 0", "history 3 pending 0"])
            }

            @Test("取り終えるのを待たずに送り、続きから取ること")
            func pushesBeforeFinishing() async throws {
                let store = try SyncBoxMock<RecordCacheMock>.ok()
                let record = try WeightRecord.manual(
                    72.4, at: "2026-09-24T07:12:00+09:00", in: "Asia/Tokyo")
                let writing = Mutex<PendingEntry?>(
                    try PendingWeightRecordWrite.creating(record).entry())
                let transport = ClientTransportMock.sync(
                    pullPages: [lastChangesPage], historyPages: [weightPage] + mealPages(3),
                    beforeAnswering: { request in
                        if request.path?.contains("beforeSequence=79") == true,
                            let entry = writing.withLock({ $0.take() })
                        {
                            try await store.apply(SyncBoxResult(enqueuing: [entry]))
                        }
                    })

                let result = try await SyncEngine.fixture(
                    store: store, transport: transport, readableKinds: kinds
                ).sync()

                let paths = transport.requests.map {
                    String(($0.request.path ?? "").prefix { $0 != "?" })
                }
                let history = "/v1/sync/history"
                let changes = "/v1/sync/changes"
                #expect(
                    paths == [
                        history, changes, history, history, "/v1/sync/writes", changes, history,
                        changes,
                    ])
                #expect(result.ending == .finished)
                #expect(store.entries.isEmpty)
            }
        }
    }
}
