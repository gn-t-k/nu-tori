import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("食後のフィードバックを出すかを保存する")
    struct SaveMealFeedbackSetting {
        @Suite("設定がまだ無いとき")
        struct NoSettings {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine

            init() throws {
                store = try .ok()
                engine = .fixture(store: store, transport: .sync())
            }

            @Test("利用状況は既定のオンのまま、答えをその場で置き、答えだけを送り待ちに足すこと")
            func savesAnswerWithDefaultUsageData() async throws {
                let outcome = try await engine.apply(.setShowsMealFeedback(false), in: .gmt)

                #expect(outcome == .written(recordCount: 1))
                #expect(
                    store.settings == .fixture(sendsUsageData: true, showsMealFeedback: false))
                #expect(
                    store.pendingAccountSettings.map(\.write) == [.updatingMealFeedback(false)])
            }
        }

        @Suite("利用状況をオフにし、食後のフィードバックを出さないと答えてあるとき")
        struct BothOff {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine

            init() throws {
                store = try .ok(
                    accountSettings: .fixture(sendsUsageData: false, showsMealFeedback: false))
                engine = .fixture(store: store, transport: .sync())
            }

            @Test("食後のフィードバックを出すように変えても、利用状況はオフのままにすること")
            func keepsUsageDataOff() async throws {
                _ = try await engine.apply(.setShowsMealFeedback(true), in: .gmt)

                #expect(
                    store.settings == .fixture(sendsUsageData: false, showsMealFeedback: true))
            }

            @Test("利用状況をオンにしても、食後のフィードバックの答えは残すこと")
            func keepsMealFeedbackAnswer() async throws {
                try await engine.setSendsUsageData(true)

                #expect(
                    store.settings == .fixture(sendsUsageData: true, showsMealFeedback: false))
            }
        }

        @Suite("答えが送り待ちにあるとき")
        struct PendingAnswer {
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine

            init() async throws {
                store = try .ok()
                transport = .sync()
                engine = .fixture(store: store, transport: transport)
                _ = try await engine.apply(.setShowsMealFeedback(true), in: .gmt)
            }

            @Test("答えだけを直す書き込みとして送り、送り待ちを空にすること")
            func pushesAnswerOnly() async throws {
                _ = try await engine.sync()

                let write = try #require(transport.pushBodies.first?.writes.first)
                #expect(
                    write
                        == .updateMealFeedbackSetting(
                            writeId: write.writeId,
                            settingsId: AccountSettings.id(
                                forAccountId: SyncEngine.fixtureAccountId),
                            showsMealFeedback: true))
                #expect(store.pendingAccountSettings.isEmpty)
            }
        }
    }
}
