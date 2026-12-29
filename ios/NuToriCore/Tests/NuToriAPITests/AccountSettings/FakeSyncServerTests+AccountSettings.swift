import Foundation
import NuToriAPI
import NuToriTestSupport
import Testing

extension FakeSyncServerTests {
    @Suite("利用状況をオフにしてから、食後のフィードバックを出さないと答えたとき")
    struct BothAccountSettingsWritten {
        let settingsId: UUID
        let client: NuToriAPIClient

        init() async throws {
            settingsId = UUID()
            client = FakeSyncServerTests.client(
                .init(
                    records: [], startedOn: FakeSyncServerTests.startedOn,
                    mealFeedback: "ひとこと"))
            _ = try await client.pushSyncWrites(
                [
                    .updateAccountSettings(
                        writeId: UUID(), settingsId: settingsId, sendsUsageData: false),
                    .updateMealFeedbackSetting(
                        writeId: UUID(), settingsId: settingsId, showsMealFeedback: false),
                ], isFinalBatch: true, clientState: .fixture())
        }

        @Test("2つの設定を重ねた記録を返すこと")
        func mergesSettings() async throws {
            let pulled = try await client.pullSyncChanges(afterSequence: 0, clientState: .fixture())

            #expect(
                pulled
                    == .pulled(
                        SyncChangesPage(
                            changes: [
                                .accountSettings(
                                    .init(
                                        id: settingsId, sendsUsageData: false,
                                        showsMealFeedback: false, remembersFromConversation: nil,
                                        remembersHealthConditions: nil, remindsMeals: nil,
                                        remindsWeight: nil))
                            ], hasMore: false, nextAfterSequence: 2,
                            startedOn: FakeSyncServerTests.startedOn)))
        }

        @Test("食事の推定が終わっても、ひとことを書かないこと")
        func writesNoFeedback() async throws {
            _ = try await client.pushSyncWrites(
                [.createMeal(writeId: UUID(), meal: try .fixture(), sentText: nil)],
                isFinalBatch: true,
                clientState: .fixture())
            _ = try await client.pullSyncChanges(afterSequence: 2, clientState: .fixture())
            _ = try await client.pullSyncChanges(afterSequence: 4, clientState: .fixture())
            let pulled = try await client.pullSyncChanges(afterSequence: 5, clientState: .fixture())

            #expect(
                pulled
                    == .pulled(
                        SyncChangesPage(
                            changes: [], hasMore: false, nextAfterSequence: 5,
                            startedOn: FakeSyncServerTests.startedOn)))
        }
    }
}
