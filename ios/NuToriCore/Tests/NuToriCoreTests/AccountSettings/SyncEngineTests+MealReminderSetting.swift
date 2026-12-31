import Foundation
import HTTPTypes
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("食事の通知を出すかを保存する")
    struct SaveMealReminderSetting {
        let store: SyncBoxMock<RecordCacheMock>
        let transport: ClientTransportMock
        let engine: SyncEngine

        init() async throws {
            store = try .ok(
                accountSettings: .fixture(sendsUsageData: false, showsMealFeedback: false))
            transport = .sync()
            engine = .fixture(store: store, transport: transport)
            _ = try await engine.apply(.setRemindsMeals(false), in: .gmt)
        }

        @Test("ほかの設定は変えずにその場で置き、この設定だけを送り待ちに足すこと")
        func keepsOtherSettings() {
            #expect(
                store.settings
                    == .fixture(
                        sendsUsageData: false, showsMealFeedback: false, remindsMeals: false))
            #expect(store.pendingAccountSettings.map(\.write) == [.updatingMealReminder(false)])
        }

        @Test("この設定だけを直す書き込みとして送り、送り待ちを空にすること")
        func pushesSettingOnly() async throws {
            _ = try await engine.sync()

            let write = try #require(transport.pushBodies.first?.writes.first)
            #expect(
                write
                    == .updateMealReminderSetting(
                        writeId: write.writeId,
                        settingsId: AccountSettings.id(forAccountId: SyncEngine.fixtureAccountId),
                        remindsMeals: false))
            #expect(store.pendingAccountSettings.isEmpty)
        }
    }

    @Suite("食事の通知のオフを送ったあと、変更を取りに行くあいだにオンに戻したとき")
    struct TurnBackOnWhilePulling {
        let store: SyncBoxMock<RecordCacheMock>
        let transport: ClientTransportMock
        let engine: SyncEngine

        init() async throws {
            store = try .ok(
                accountSettings: .fixture(sendsUsageData: true),
                state: .fixture(hasCompletedInitialPull: true))
            let settingsId =
                AccountSettings.id(forAccountId: SyncEngine.fixtureAccountId).uuidString
            let (pulling, startPulling) = AsyncStream<Void>.makeStream()
            let (turnedOn, finishTurningOn) = AsyncStream<Void>.makeStream()
            transport = .sync(
                pullPages: [
                    """
                    {"changes":[
                      {"sequence":1,"kind":"account_settings","recordId":"\(settingsId)",
                       "record":{"id":"\(settingsId)","sendsUsageData":false,"remindsMeals":false}}
                    ],"hasMore":false,"nextAfterSequence":1,"startedOn":null}
                    """
                ],
                beforeAnswering: { request in
                    guard request.path?.hasPrefix("/v1/sync/changes") == true else { return }
                    startPulling.finish()
                    for await _ in turnedOn {}
                })
            engine = .fixture(store: store, transport: transport)
            _ = try await engine.apply(.setRemindsMeals(false), in: .gmt)
            async let synced = engine.sync()
            for await _ in pulling {}
            _ = try await engine.apply(.setRemindsMeals(true), in: .gmt)
            finishTurningOn.finish()
            _ = try await synced
        }

        @Test("届いた前のオフで戻さず、ほかの設定は届いた値にすること")
        func keepsUnsentSetting() {
            #expect(store.settings == .fixture(sendsUsageData: false, remindsMeals: true))
        }

        @Test("オンに戻した書き込みを、次の同期で送ること")
        func pushesUnsentSetting() async throws {
            #expect(store.pendingAccountSettings.map(\.write) == [.updatingMealReminder(true)])
            _ = try await engine.sync()
            #expect(store.pendingAccountSettings.isEmpty)
        }
    }
}
