import Foundation
import Testing

@testable import NuToriAPI

extension FakeSyncServerTests {
    @Suite("1回目の推定に失敗する場面で、やり直しを1回まで受け付けるとき")
    struct MealEstimationRetries {
        let meal: SyncedMeal
        let dish: SyncedDish
        let client: NuToriAPIClient

        init() throws {
            let meal = try SyncedMeal.fixture()
            let dish = try SyncedDish.fixture(mealId: meal.id)
            self.meal = meal
            self.dish = dish
            client = FakeSyncServerTests.client(
                .init(
                    records: [
                        .meal(meal),
                        .mealEstimationStatus(.init(mealId: meal.id, status: .estimating)),
                    ],
                    startedOn: FakeSyncServerTests.startedOn,
                    estimatedDishes: { _ in [.dish(dish)] },
                    failedMealEstimations: 1, maximumMealEstimationRetries: 1))
        }

        func pull(after sequence: Int) async throws -> [SyncChange] {
            guard
                case .pulled(let page) = try await client.pullSyncChanges(
                    afterSequence: sequence, clientState: .fixture())
            else { return [] }
            return page.changes
        }

        func retry(mealId: UUID) async throws -> [SyncWriteResult.Outcome] {
            guard
                case .pushed(let results) = try await client.pushSyncWrites(
                    [.retryMealEstimation(writeId: UUID(), mealId: mealId)], isFinalBatch: true,
                    clientState: .fixture())
            else { return [] }
            return results.map(\.outcome)
        }

        func status(_ status: SyncedMealEstimationStatus.Status) -> SyncChange {
            .mealEstimationStatus(.init(mealId: meal.id, status: status))
        }

        @Test("失敗したあとやり直すと、推定し直し中を返し、次の取得で推定できたことと料理を返すこと")
        func estimatesAfterRetry() async throws {
            _ = try await pull(after: 0)

            #expect(try await pull(after: 2) == [status(.failedRetryable(notBefore: nil))])
            #expect(try await retry(mealId: meal.id) == [.applied])
            #expect(try await pull(after: 3) == [status(.retrying)])
            #expect(try await pull(after: 4) == [status(.estimated), .dish(dish)])
        }

        @Test("もう失敗していない食事のやり直しは、推定をやり直さず、今の状態を返し直すこと")
        func redeliversWhenNotFailed() async throws {
            #expect(try await retry(mealId: meal.id) == [.applied])
            #expect(try await pull(after: 2) == [status(.estimating)])
        }

        @Test("無い食事のやり直しは、記録が無いとして断ること")
        func rejectsUnknownMeal() async throws {
            #expect(try await retry(mealId: UUID()) == [.rejected(.recordNotFound)])
        }
    }

    @Suite("やり直しの上限に達した、推定に失敗した食事をやり直したとき")
    struct MealEstimationRetriedTooOften {
        @Test("押しすぎとして断り、失敗した状態を返し直すこと")
        func rejectsAndRedelivers() async throws {
            let meal = try SyncedMeal.fixture()
            let failed = SyncChange.mealEstimationStatus(
                .init(mealId: meal.id, status: .failedRetryable(notBefore: nil)))
            let client = FakeSyncServerTests.client(
                .init(
                    records: [.meal(meal), failed], startedOn: FakeSyncServerTests.startedOn,
                    maximumMealEstimationRetries: 0))
            let writeId = UUID()

            let pushed = try await client.pushSyncWrites(
                [.retryMealEstimation(writeId: writeId, mealId: meal.id)], isFinalBatch: true,
                clientState: .fixture())
            let pulled = try await client.pullSyncChanges(afterSequence: 2, clientState: .fixture())

            #expect(
                pushed
                    == .pushed([
                        SyncWriteResult(
                            writeId: writeId, outcome: .rejected(.retriedTooOften),
                            current: .value(.meal(meal)))
                    ]))
            #expect(
                pulled
                    == .pulled(
                        SyncChangesPage(
                            changes: [failed], hasMore: false, nextAfterSequence: 3,
                            startedOn: FakeSyncServerTests.startedOn)))
        }
    }
}
