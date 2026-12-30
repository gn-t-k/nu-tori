import Foundation
import HTTPTypes
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("更新で読める種類が増えた分を、あとから取る")
    struct AwaitedHistory {
        static let settingsPage = """
            {"changes":[{"sequence":3,"kind":"account_settings",
              "recordId":"\(AccountSettings.fixture(sendsUsageData: true).id.canonicalString)",
              "record":{"id":"\(AccountSettings.fixture(sendsUsageData: true).id.canonicalString)",
                "sendsUsageData":false}}],"nextBeforeSequence":null,
             "newestSequence":0,"completeFrom":null,"startedOn":null}
            """

        static func weightPage(_ id: UUID, sequence: Int, nextBeforeSequence: Int?) -> String {
            """
            {"changes":[{"sequence":\(sequence),"kind":"weight_record",
              "recordId":"\(id.canonicalString)",
              "record":{"id":"\(id.canonicalString)","weightKg":73.1,"measuredAt":1767225600000,
                "timeZone":"Asia/Tokyo","version":1}}],
             "nextBeforeSequence":\(nextBeforeSequence.map(String.init) ?? "null"),
             "newestSequence":0,"completeFrom":null,"startedOn":null}
            """
        }

        static func upToDatePage(_ sequence: Int) -> String {
            #"{"changes":[],"hasMore":false,"nextAfterSequence":\#(sequence),"startedOn":null}"#
        }

        @Suite("種類が1つ増えて、更新して最初に同期するとき")
        struct NewReadableKind {
            let cached: WeightRecord
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine

            init() throws {
                cached = try .manual(72.4, at: "2026-09-24T07:12:00+09:00", in: "Asia/Tokyo")
                store = try .ok(
                    records: [cached],
                    state: .fixture(
                        afterSequence: 42, hasCompletedInitialPull: true,
                        readableKinds: [.weightRecord]))
                transport = .sync(
                    pullPages: [upToDatePage(42)], historyPages: [settingsPage])
                engine = .fixture(
                    store: store, transport: transport,
                    readableKinds: [.accountSettings, .weightRecord])
            }

            @Test("続きの位置から取り、増えた種類だけを新しい順に取って当てること")
            func pullsOnlyAddedKind() async throws {
                let result = try await engine.sync()

                #expect(try transport.pullQueries.map { $0["afterSequence"] } == ["42"])
                #expect(
                    transport.historyQueries
                        == [.init(kinds: ["account_settings"], beforeSequence: nil)])
                #expect(try await store.accountSettings()?.sendsUsageData == false)
                #expect(result.ending == .finished)
            }

            @Test("前の記録と、初回の取得を終えた印を残し、待っている分を無くすこと")
            func keepsWhatItHad() async throws {
                _ = try await engine.sync()

                #expect(store.records[cached.id] == cached)
                #expect(
                    store.state
                        == .fixture(
                            afterSequence: 42, hasCompletedInitialPull: true,
                            readableKinds: [.accountSettings, .weightRecord]))
            }

            @Test("次の同期では、もう取らないこと")
            func pullsOnce() async throws {
                _ = try await engine.sync()
                _ = try await engine.sync()

                #expect(transport.historyQueries.count == 1)
            }
        }

        @Suite("2ページあるうちの2ページめで、つながらなかったとき")
        struct Interrupted {
            let ids = [UUID(), UUID()]
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine

            init() throws {
                store = try .ok(
                    state: .fixture(
                        afterSequence: 42, hasCompletedInitialPull: true, readableKinds: []))
                transport = .sync(
                    pullPages: [upToDatePage(42)],
                    historyPages: [
                        weightPage(ids[0], sequence: 30, nextBeforeSequence: 30),
                        weightPage(ids[1], sequence: 7, nextBeforeSequence: nil),
                    ],
                    historyStatuses: [.ok, .internalServerError, .ok])
                engine = .fixture(store: store, transport: transport)
            }

            @Test("届いた分を残して止まり、続きの位置を覚えること")
            func remembersPosition() async throws {
                let result = try await engine.sync()

                #expect(result.ending == .stopped(.unavailable))
                #expect(Set(store.records.keys) == [ids[0]])
                #expect(
                    store.state?.awaitedHistory
                        == .init(kinds: [.weightRecord], beforeSequence: 30))
            }

            @Test("次の同期で、続きから取り終えること")
            func resumes() async throws {
                _ = try await engine.sync()
                let result = try await engine.sync()

                #expect(result.ending == .finished)
                #expect(transport.historyQueries.map(\.beforeSequence) == [nil, "30", "30"])
                #expect(Set(store.records.keys) == Set(ids))
                #expect(store.state?.awaitedHistory == nil)
            }
        }

        @Suite("取り終える前に、読める種類がまた増えたとき")
        struct AddedWhileAwaiting {
            @Test("待っていた種類と合わせて、はじめから取ること")
            func startsOverWithBoth() async throws {
                let transport = ClientTransportMock.sync(pullPages: [upToDatePage(42)])
                let engine = SyncEngine.fixture(
                    store: try .ok(
                        state: .fixture(
                            afterSequence: 42, hasCompletedInitialPull: true,
                            readableKinds: [.weightRecord],
                            awaitedHistory: .init(kinds: [.weightRecord], beforeSequence: 30))),
                    transport: transport, readableKinds: [.accountSettings, .weightRecord])

                _ = try await engine.sync()

                #expect(
                    transport.historyQueries == [
                        .init(kinds: ["account_settings", "weight_record"], beforeSequence: nil)
                    ])
            }
        }

        @Suite("読み方が変わって、更新して最初に同期するとき")
        struct NewReadingVersion {
            @Test("続きの位置を保ったまま、読める種類を全部取り直すこと")
            func pullsAllKinds() async throws {
                let store = try SyncBoxMock<RecordCacheMock>.ok(
                    state: .fixture(
                        afterSequence: 42, hasCompletedInitialPull: true, readingVersion: 0))
                let transport = ClientTransportMock.sync(pullPages: [upToDatePage(42)])

                _ = try await SyncEngine.fixture(store: store, transport: transport).sync()

                #expect(
                    transport.historyQueries
                        == [.init(kinds: ["weight_record"], beforeSequence: nil)])
                #expect(store.state?.readingVersion == SyncState.currentReadingVersion)
            }
        }

        @Suite("初回の取得の途中で更新し、読める種類が増えたとき")
        struct AddedDuringInitialPull {
            @Test("全部の種類を、はじめから新しい順に取り直すこと")
            func startsOver() async throws {
                let store = try SyncBoxMock<RecordCacheMock>.ok(
                    state: .fixture(
                        afterSequence: 500,
                        awaitedHistory: .init(kinds: [.meal], beforeSequence: 30),
                        completeFrom: "2026-09-20"))
                let transport = ClientTransportMock.sync(pullPages: [upToDatePage(0)])

                _ = try await SyncEngine.fixture(
                    store: store, transport: transport,
                    readableKinds: [.amountQuestion, .meal, .weightRecord]
                ).sync()

                #expect(
                    transport.historyQueries == [
                        .init(kinds: ["weight_record"], beforeSequence: nil),
                        .init(kinds: ["amount_question", "meal"], beforeSequence: nil),
                    ])
                #expect(store.appliedSyncStates.map(\.completeFrom).allSatisfy { $0 == nil })
            }
        }

        @Suite("初回の取得の途中で更新し、増えた種類を取りに行けなかったとき")
        struct UpdatedDuringInitialPull {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine

            init() throws {
                store = try .ok(state: .fixture(afterSequence: 1, readableKinds: []))
                engine = .fixture(
                    store: store,
                    transport: .sync(
                        pullPages: [upToDatePage(42)],
                        historyStatuses: [.internalServerError, .ok]))
            }

            @Test("初回の取得を終えた印を付けず、次の同期で増えた種類を取り終えたら付けること")
            func completesAfterHistory() async throws {
                _ = try await engine.sync()
                let afterInterruption = store.state?.hasCompletedInitialPull
                _ = try await engine.sync()

                #expect(afterInterruption == false)
                #expect(store.state?.hasCompletedInitialPull == true)
            }
        }

        @Suite("初回の取得の途中で、増えた種類だけを待っていたとき")
        struct AwaitingOnlyAddedKinds {
            @Test("変更の続きを、取り終えた位置から取りに行くこと")
            func keepsPosition() async throws {
                let transport = ClientTransportMock.sync(pullPages: [upToDatePage(60)])

                _ = try await SyncEngine.fixture(
                    store: .ok(
                        state: .fixture(
                            afterSequence: 60, readableKinds: [.meal, .weightRecord],
                            awaitedHistory: .init(kinds: [.weightRecord], beforeSequence: nil))),
                    transport: transport, readableKinds: [.meal, .weightRecord]
                ).sync()

                #expect(try transport.pullQueries.first?["afterSequence"] == "60")
            }
        }

        @Suite("変更の続きを取りに行けなかったとき")
        struct ForwardPullStopped {
            @Test("増えた種類を取りに行かず、待ったままにすること")
            func waits() async throws {
                let store = try SyncBoxMock<RecordCacheMock>.ok(
                    state: .fixture(
                        afterSequence: 42, hasCompletedInitialPull: true, readableKinds: []))
                let transport = ClientTransportMock.sync(pullStatus: .internalServerError)

                _ = try await SyncEngine.fixture(store: store, transport: transport).sync()

                #expect(transport.historyQueries.isEmpty)
                #expect(
                    store.state?.awaitedHistory
                        == .init(kinds: [.weightRecord], beforeSequence: nil))
            }
        }
    }
}
