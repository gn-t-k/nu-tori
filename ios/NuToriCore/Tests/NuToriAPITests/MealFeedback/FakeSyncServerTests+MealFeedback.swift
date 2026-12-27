import Foundation
import NuToriAPI
import NuToriTestSupport
import Testing

extension FakeSyncServerTests {
    @Suite("食後のフィードバックを書く場面で、食事の推定が終わったことを返したとき")
    struct MealFeedbackWritten {
        let first: SyncedMeal
        let second: SyncedMeal
        let client: NuToriAPIClient

        init() async throws {
            first = try .fixture()
            second = SyncedMeal(
                id: UUID(), eatenAt: first.eatenAt,
                eatenUtcOffsetSeconds: first.eatenUtcOffsetSeconds, sentAt: first.sentAt,
                sentTimeZone: first.sentTimeZone, entryMethod: first.entryMethod,
                photoIds: [UUID()])
            client = FakeSyncServerTests.client(
                .init(
                    records: [], startedOn: FakeSyncServerTests.startedOn,
                    mealFeedback: "ひとこと"))
            _ = try await client.pushSyncWrites(
                [.createMeal(writeId: UUID(), meal: first, sentText: nil)], isFinalBatch: true,
                clientState: .fixture())
            _ = try await client.pullSyncChanges(afterSequence: 0, clientState: .fixture())
            _ = try await client.pullSyncChanges(afterSequence: 2, clientState: .fixture())
        }

        @Test("その次の取得で、設定を聞くひとことを返すこと")
        func returnsAskingFeedbackOnNextPull() async throws {
            let pulled = try await client.pullSyncChanges(afterSequence: 3, clientState: .fixture())

            #expect(
                pulled
                    == .pulled(
                        SyncChangesPage(
                            changes: [
                                .mealFeedback(
                                    .init(mealId: first.id, body: "ひとこと", asksSetting: true))
                            ], hasMore: false, nextAfterSequence: 4,
                            startedOn: FakeSyncServerTests.startedOn)))
        }

        @Test("2つめの食事のひとことでは、設定を聞かないこと")
        func asksOnlyOnce() async throws {
            _ = try await client.pullSyncChanges(afterSequence: 3, clientState: .fixture())
            _ = try await client.pushSyncWrites(
                [.createMeal(writeId: UUID(), meal: second, sentText: nil)], isFinalBatch: true,
                clientState: .fixture())
            _ = try await client.pullSyncChanges(afterSequence: 4, clientState: .fixture())
            _ = try await client.pullSyncChanges(afterSequence: 6, clientState: .fixture())
            let pulled = try await client.pullSyncChanges(afterSequence: 7, clientState: .fixture())

            #expect(
                pulled
                    == .pulled(
                        SyncChangesPage(
                            changes: [
                                .mealFeedback(
                                    .init(mealId: second.id, body: "ひとこと", asksSetting: false))
                            ], hasMore: false, nextAfterSequence: 8,
                            startedOn: FakeSyncServerTests.startedOn)))
        }

        @Test("食事を消すと、食事とひとことの削除の印を返すこと")
        func deletesFeedbackWithMeal() async throws {
            _ = try await client.pullSyncChanges(afterSequence: 3, clientState: .fixture())
            _ = try await client.pushSyncWrites(
                [.deleteMeal(writeId: UUID(), mealId: first.id)], isFinalBatch: true,
                clientState: .fixture())
            let pulled = try await client.pullSyncChanges(afterSequence: 4, clientState: .fixture())

            #expect(
                pulled
                    == .pulled(
                        SyncChangesPage(
                            changes: [
                                .mealDeletion(mealId: first.id),
                                .mealFeedbackDeletion(mealId: first.id),
                            ], hasMore: false, nextAfterSequence: 6,
                            startedOn: FakeSyncServerTests.startedOn)))
        }
    }
}
