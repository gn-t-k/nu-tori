import Foundation
import NuToriAPI
import NuToriCore
import Testing

@Suite("アカウントの設定の同期の入口")
struct AccountSettingsSyncKindTests {
    @Suite("送り待ちから送る書き込みを作るとき")
    struct MakingWrite {
        let write: PendingAccountSettingsWrite

        init() {
            write = PendingAccountSettingsWrite(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow,
                write: .updatingUsageData(false))
        }

        @Test("設定を直す書き込みにし、書き込みの ID を引き継ぐこと")
        func makesUpdateAccountSettings() throws {
            let sent = try AccountSettingsSyncKind().syncWrite(for: try write.entry())

            #expect(
                sent
                    == .updateAccountSettings(
                        writeId: write.writeId,
                        settingsId: AccountSettings.fixture(sendsUsageData: false).id,
                        sendsUsageData: false))
        }

        @Test("体重記録の送り待ちは、作れないこと")
        func rejectsOtherKind() throws {
            let weight = PendingWeightRecordWrite(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow,
                write: .sourceDeletedWeightRecord(recordId: UUID()))

            #expect(throws: PendingEntry.InvalidContentError.self) {
                try AccountSettingsSyncKind().syncWrite(for: try weight.entry())
            }
        }
    }

    @Suite("取りに行った変更から今の設定を選ぶとき")
    struct Picking {
        let id = AccountSettings.fixture(sendsUsageData: true).id

        @Test("複数届いたら、最後の設定を選び、無ければ nil にすること")
        func picksLast() {
            let changes: [SyncChange] = [
                .accountSettings(
                    .init(
                        id: id, sendsUsageData: true, showsMealFeedback: nil,
                        remembersFromConversation: nil, remembersHealthConditions: nil,
                        remindsMeals: nil, remindsWeight: nil)),
                .unknown(kind: "note"),
                .accountSettings(
                    .init(
                        id: id, sendsUsageData: false, showsMealFeedback: nil,
                        remembersFromConversation: nil, remembersHealthConditions: nil,
                        remindsMeals: nil, remindsWeight: nil)),
            ]

            #expect(
                AccountSettingsSyncKind.latestSettings(in: changes)
                    == AccountSettings(
                        id: id, sendsUsageData: false, showsMealFeedback: nil,
                        remembersFromConversation: nil, remembersHealthConditions: nil,
                        remindsMeals: nil, remindsWeight: nil))
            #expect(AccountSettingsSyncKind.latestSettings(in: []) == nil)
        }
    }

    @Suite("取りに行った変更をキャッシュに当てるとき")
    struct Applying {
        let kind = AccountSettingsSyncKind()
        let cache = MemorySingleRecordCache<AccountSettings>()
        let id = AccountSettings.fixture(sendsUsageData: true).id

        @Test("届いた設定がキャッシュに入ること")
        func storesArrivedSettings() throws {
            try kind.apply(
                [
                    .accountSettings(
                        .init(
                            id: id, sendsUsageData: true, showsMealFeedback: nil,
                            remembersFromConversation: nil, remembersHealthConditions: nil,
                            remindsMeals: nil, remindsWeight: nil))
                ],
                to: cache)

            #expect(
                cache.read()
                    == AccountSettings(
                        id: id, sendsUsageData: true, showsMealFeedback: nil,
                        remembersFromConversation: nil, remembersHealthConditions: nil,
                        remindsMeals: nil, remindsWeight: nil))
        }

        @Test("食後のフィードバックを出すかの答えも、キャッシュに入ること")
        func storesMealFeedbackAnswer() throws {
            try kind.apply(
                [
                    .accountSettings(
                        .init(
                            id: id, sendsUsageData: true, showsMealFeedback: false,
                            remembersFromConversation: nil, remembersHealthConditions: nil,
                            remindsMeals: nil, remindsWeight: nil))
                ],
                to: cache)

            #expect(cache.read()?.showsMealFeedback == false)
        }

        @Test("続けて届いたら、最後に届いた設定にすること")
        func keepsLatestSettings() throws {
            try kind.apply(
                [
                    .accountSettings(
                        .init(
                            id: id, sendsUsageData: true, showsMealFeedback: nil,
                            remembersFromConversation: nil, remembersHealthConditions: nil,
                            remindsMeals: nil, remindsWeight: nil)),
                    .accountSettings(
                        .init(
                            id: id, sendsUsageData: false, showsMealFeedback: nil,
                            remembersFromConversation: nil, remembersHealthConditions: nil,
                            remindsMeals: nil, remindsWeight: nil)),
                ], to: cache)

            #expect(
                cache.read()
                    == AccountSettings(
                        id: id, sendsUsageData: false, showsMealFeedback: nil,
                        remembersFromConversation: nil, remembersHealthConditions: nil,
                        remindsMeals: nil, remindsWeight: nil))
        }

    }

    @Suite("設定がキャッシュにあるとき")
    struct Cached {
        let kind = AccountSettingsSyncKind()
        let cache = MemorySingleRecordCache<AccountSettings>()
        let id = AccountSettings.fixture(sendsUsageData: true).id

        init() throws {
            try kind.apply(
                [
                    .accountSettings(
                        .init(
                            id: id, sendsUsageData: true, showsMealFeedback: nil,
                            remembersFromConversation: nil, remembersHealthConditions: nil,
                            remindsMeals: nil, remindsWeight: nil))
                ],
                to: cache)
        }

        @Test("設定の無い変更は、キャッシュの設定を変えないこと")
        func keepsSettingsWithoutChange() throws {
            try kind.apply([.unknown(kind: "note")], to: cache)

            #expect(
                cache.read()
                    == AccountSettings(
                        id: id, sendsUsageData: true, showsMealFeedback: nil,
                        remembersFromConversation: nil, remembersHealthConditions: nil,
                        remindsMeals: nil, remindsWeight: nil))
        }

        @Test("空にすると、設定がキャッシュから無くなること")
        func erases() throws {
            try kind.erase(cache)

            #expect(cache.read() == nil)
        }
    }
}
