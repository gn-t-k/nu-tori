import Foundation
import HTTPTypes
import NuToriAPI
import NuToriCore
import NuToriTestSupport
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

            @Test("体重を先に、食事と会話をまとめて新しい順に取り、そのあいだの変更を最後に取ること")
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
                #expect(try transport.pullQueries.map { $0["afterSequence"] } == ["90"])
            }

            @Test("食事が届くごとにそろった日を広げ、全部取り終えるまで初回の取得を終えたとみなさないこと")
            func widensCompleteDays() async throws {
                _ = try await engine.sync()

                #expect(
                    store.appliedSyncStates.map(\.completeFrom) == [
                        nil, "2026-09-29", "2026-09-28", "2026-09-28", "2026-09-28",
                    ])
                #expect(
                    store.appliedSyncStates.map(\.hasCompletedInitialPull)
                        == [false, false, false, false, true])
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
                #expect(
                    store.shows == [
                        page, page, .held, page, .held, page, page, .held, page, page, page, page,
                        .held, page, .held, .only([.notice]), .held,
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

            @Test("そろった日を覚えて止まり、変更の続きは取りに行かないこと")
            func remembersCompleteDays() async throws {
                let result = try await engine.sync()

                #expect(result.ending == .stopped(.unavailable))
                #expect(store.state?.completeFrom == "2026-09-29")
                #expect(store.state?.hasCompletedInitialPull == false)
                #expect(try transport.pullQueries.isEmpty)
            }

            @Test("次の同期で、続きから取り終えること")
            func resumes() async throws {
                _ = try await engine.sync()
                let result = try await engine.sync()

                #expect(result.ending == .finished)
                #expect(
                    transport.historyQueries.map(\.beforeSequence) == [nil, nil, "79", "79"])
                #expect(store.state?.hasCompletedInitialPull == true)
            }
        }
    }
}
