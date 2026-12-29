import Foundation
import NuToriCore
import NuToriTestSupport
import Testing

@Suite("画面を組み直すたびに使う食事のカード")
@MainActor
struct LatestMealCardsTests {
    let cache = TimelineCache()
    let latest = LatestMealCards()
    let store: SyncBoxMock<RecordCacheMock>
    let meal: Meal
    let dish: Dish
    let ingredient: Ingredient

    init() async throws {
        store = try .ok(state: .fixture(hasCompletedInitialPull: true))
        meal = try .fixture(
            eatenAt: "2026-09-24T12:10:00+09:00", sentAt: "2026-09-24T12:11:00+09:00")
        dish = .fixture(mealId: meal.id)
        ingredient = .fixture(dishId: dish.id)
        store.cache.mealCache.upsert(meal)
        store.cache.dishCache.upsert(dish)
        store.cache.ingredientCache.upsert(ingredient)
        store.cache.mealEstimationStatusCache.upsert(.init(mealId: meal.id, status: .estimated))
        await cache.refresh([], from: store)
    }

    @Test("記録から組んだカードと同じであること")
    func matchesCardsBuiltFromRecords() throws {
        let records = try #require(cache.records)

        #expect(
            try cards()
                == records.timelineRecords.mealCards(
                    recordedOnThisDevice: [], unsentDishWrites: [:]))
        #expect(try cards().map(\.contents.dishes.count) == [1])
    }

    @Test("食事と関わらない種類を読み直しても、カードを作り直さないこと")
    func keepsCardsWhenOtherKindsChange() async throws {
        let before = try cards()
        store.cache.goalCache.upsert(try .maintaining())
        await cache.refresh([.goal], from: store)
        let after = try cards()

        #expect(cache.records?.goals.count == 1)
        #expect(Self.address(of: before) == Self.address(of: after))
    }

    @Test("食事・料理・材料が変わると、新しいカードを返すこと")
    func rebuildsWhenRecordsChange() async throws {
        _ = try cards()

        store.cache.ingredientCache.removeAll()
        await cache.refresh([.ingredient], from: store)
        #expect(try cards().first?.contents.dishes.first?.ingredients.isEmpty == true)

        store.cache.dishCache.removeAll()
        await cache.refresh([.dish], from: store)
        #expect(try cards().first?.contents.dishes.isEmpty == true)

        store.cache.mealCache.removeAll()
        await cache.refresh([.meal], from: store)
        #expect(try cards().isEmpty)
    }

    @Test("ほかの食事が変わっても、変わっていない食事のカードは作り直さないこと")
    func keepsUnchangedCards() async throws {
        let other = try Meal.fixture(
            eatenAt: "2026-09-25T12:10:00+09:00", sentAt: "2026-09-25T12:11:00+09:00")
        let before = try #require(try cards().first)

        store.cache.mealCache.upsert(other)
        await cache.refresh([.meal], from: store)
        let after = try cards()
        let kept = try #require(after.first { $0.meal.id == meal.id })

        #expect(Set(after.map(\.meal.id)) == [meal.id, other.id])
        #expect(kept == before)
        #expect(Self.address(of: kept.contents.dishes) == Self.address(of: before.contents.dishes))
    }

    @Test("食事と料理の推定の状態が変わると、新しいカードを返すこと")
    func rebuildsWhenStatusesChange() async throws {
        let before = try cards()
        store.cache.dishEstimationStatusCache.upsert(
            .init(dishId: dish.id, status: .estimating))
        await cache.refresh([.dishEstimationStatus], from: store)
        #expect(try cards() != before)

        store.cache.mealEstimationStatusCache.upsert(.init(mealId: meal.id, status: .failed))
        await cache.refresh([.mealEstimationStatus], from: store)
        #expect(try cards().first?.status == .failed)
    }

    @Test("この端末で記録した食事と、送っていない料理の直しが変わると、新しいカードを返すこと")
    func rebuildsWhenDeviceStateChanges() throws {
        let before = try cards()

        #expect(try cards(recordedOnThisDevice: [meal.id]).first?.recordedOnThisDevice == true)
        #expect(try cards(unsentDishWrites: [dish.id: .estimation]) != before)
        #expect(try cards() == before)
    }

    private func cards(
        recordedOnThisDevice: Set<UUID> = [], unsentDishWrites: [UUID: UnsentDishWrite] = [:]
    ) throws -> [MealCard] {
        latest.cards(
            of: try #require(cache.records), recordedOnThisDevice: recordedOnThisDevice,
            unsentDishWrites: unsentDishWrites)
    }

    private static func address<Element>(of elements: [Element]) -> UnsafePointer<Element>? {
        elements.withUnsafeBufferPointer(\.baseAddress)
    }
}
