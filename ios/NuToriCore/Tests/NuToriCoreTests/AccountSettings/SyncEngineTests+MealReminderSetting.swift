import Foundation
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
}
