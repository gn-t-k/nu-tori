import Foundation
import NuToriCore
import NuToriTestSupport
import Testing

@Suite("推定を終えたあと、食後のフィードバックを待って取りに行く")
struct MealFeedbackFollowUpTests {
    let now: Date
    let clock = WaitingClock()
    let store: SyncBoxMock<RecordCacheMock>
    let followUp: MealFeedbackFollowUp

    init() throws {
        let now = try Date("2026-09-22T12:10:00+09:00", strategy: .iso8601)
        self.now = now
        store = try .ok()
        followUp = MealFeedbackFollowUp(
            estimatedAt: clock.now(),
            cache: store, date: { now }, now: clock.now, wait: clock.wait)
    }

    private func addMeal(
        sentAt: String = "2026-09-22T12:09:00+09:00",
        entry: Meal.Entry = .captured(sentTextId: nil),
        status: MealEstimationStatus?
    ) throws -> UUID {
        let meal = try Meal.fixture(
            eatenAt: "2026-09-22T12:00:00+09:00", sentAt: sentAt, entry: entry)
        store.cache.mealCache.upsert(meal)
        if let status {
            store.cache.mealEstimationStatusCache.upsert(.init(mealId: meal.id, status: status))
        }
        return meal.id
    }

    private func addFeedback(mealId: UUID) {
        store.cache.mealFeedbackCache.upsert(
            MealFeedback(mealId: mealId, body: "たんぱく質がしっかりとれました。", asksSetting: false))
    }

    private func pullCount(
        ending: SyncResult.Ending = .finished, afterPull: (Int) -> Void = { _ in }
    ) async throws -> Int {
        var count = 0
        try await followUp.run {
            count += 1
            afterPull(count)
            return SyncResult(rejectedWrites: [], ending: ending)
        }
        return count
    }

    @Test("届かなければ、推定を終えてから30秒まで3秒おきに取りに行ってやめること")
    func stopsAfterThirtySeconds() async throws {
        _ = try addMeal(status: .estimated)

        #expect(try await pullCount() == 10)
        #expect(clock.waits == Array(repeating: .seconds(3), count: 10))
    }

    @Test("届いたらやめること")
    func stopsOnArrival() async throws {
        let mealId = try addMeal(status: .estimated)

        #expect(
            try await pullCount { count in
                if count == 2 { addFeedback(mealId: mealId) }
            } == 2)
    }

    @Test("いつもの料理の食事は、推定の状態が届く前でも取りに行くこと")
    func followsUsualDishMealBeforeStatus() async throws {
        _ = try addMeal(entry: .usualDish, status: nil)

        #expect(try await pullCount() == 10)
    }

    @Test("すでに届いていれば、取りに行かないこと")
    func doesNotFollowWhenArrived() async throws {
        addFeedback(mealId: try addMeal(status: .estimated))

        #expect(try await pullCount() == 0)
    }

    @Test("設定が「出さない」なら、取りに行かないこと")
    func doesNotFollowWhenHidden() async throws {
        _ = try addMeal(status: .estimated)
        store.cache.accountSettingsCache.write(
            .fixture(sendsUsageData: true, showsMealFeedback: false))

        #expect(try await pullCount() == 0)
    }

    @Test("送ってから10分を過ぎた食事のためには、取りに行かないこと")
    func doesNotFollowOldMeal() async throws {
        _ = try addMeal(sentAt: "2026-09-22T11:59:59+09:00", status: .estimated)

        #expect(try await pullCount() == 0)
    }

    @Test("料理を推定できなかった食事のためには、取りに行かないこと")
    func doesNotFollowMealWithoutDishes() async throws {
        _ = try addMeal(status: .noDishes)

        #expect(try await pullCount() == 0)
    }

    @Test("同期を終えられなければ、やめること")
    func stopsWhenSyncStops() async throws {
        _ = try addMeal(status: .estimated)

        #expect(try await pullCount(ending: .stopped(.unavailable)) == 1)
    }
}
