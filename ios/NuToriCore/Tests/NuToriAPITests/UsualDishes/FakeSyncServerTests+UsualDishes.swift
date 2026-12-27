import Foundation
import Testing

@testable import NuToriAPI

extension FakeSyncServerTests {
    @Suite("偽の同期サーバーが学ぶいつもの料理")
    struct LearnedUsualDishes {
        @Test("推定できた食事の材料のある料理を、名前ごとの回数の多い順、同じ回数なら新しい順に、名前ごとのいちばん新しい料理で並べること")
        func ranksByCountThenRecency() {
            let breakfast = Self.meal(hour: 7)
            let lunch = Self.meal(hour: 12)
            let dinner = Self.meal(hour: 19)
            let oldProtein = Self.dish("プロテイン", in: breakfast)
            let banana = Self.dish("バナナ", in: breakfast)
            let newProtein = Self.dish("プロテイン ", in: lunch)
            let curry = Self.dish("カレーライス", in: dinner)
            let changes =
                [breakfast, lunch, dinner].flatMap(Self.estimated)
                + [oldProtein, banana, newProtein, curry].flatMap(Self.withIngredient)

            #expect(
                FakeSyncServer.learnedUsualDishes(from: changes)
                    == .usualDishes(
                        SyncedUsualDishes(dishIds: [newProtein.id, curry.id, banana.id])))
        }

        @Test("推定を待つ食事の料理、推定し直しを待つ料理、材料の無い料理を並べないこと")
        func skipsUnsettledDishes() {
            let estimating = Self.meal(hour: 7)
            let estimated = Self.meal(hour: 12)
            let inEstimatingMeal = Self.dish("親子丼", in: estimating)
            let reestimating = Self.dish("カツ丼", in: estimated)
            let withoutIngredients = Self.dish("水", in: estimated)
            let changes: [SyncChange] =
                [
                    .meal(estimating),
                    .mealEstimationStatus(.init(mealId: estimating.id, status: .estimating)),
                ] + Self.estimated(estimated)
                + [inEstimatingMeal, reestimating].flatMap(Self.withIngredient)
                + [
                    .dish(withoutIngredients),
                    .dishEstimationStatus(.init(dishId: reestimating.id, status: .estimating)),
                ]

            #expect(FakeSyncServer.learnedUsualDishes(from: changes) == .usualDishesAbsence)
        }

        @Suite("学ぶ場面で、食事を作る書き込みを受け付けたとき")
        struct Learning {
            let dish: SyncedDish
            let client: NuToriAPIClient

            init() async throws {
                let meal = try SyncedMeal.fixture()
                let dish = try SyncedDish.fixture(mealId: meal.id)
                self.dish = dish
                client = FakeSyncServerTests.client(
                    .init(
                        records: [], startedOn: FakeSyncServerTests.startedOn,
                        estimatedDishes: { _ in LearnedUsualDishes.withIngredient(dish) },
                        learnsUsualDishes: true))
                _ = try await client.pushSyncWrites(
                    [.createMeal(writeId: UUID(), meal: meal, sentText: nil)], isFinalBatch: true,
                    clientState: .fixture())
            }

            @Test("推定中のあいだは並びを返さず、推定できた取得で、その料理の並びを返すこと")
            func learnsWhenEstimated() async throws {
                let first = try await client.pullSyncChanges(
                    afterSequence: 0, clientState: .fixture())
                let second = try await client.pullSyncChanges(
                    afterSequence: 2, clientState: .fixture())

                guard case .pulled(let estimating) = first, case .pulled(let estimated) = second
                else {
                    Issue.record("取りに行けなかった")
                    return
                }
                #expect(!estimating.changes.contains { $0.recordKind == .usualDishes })
                #expect(
                    estimated.changes.last
                        == .usualDishes(SyncedUsualDishes(dishIds: [dish.id])))
            }
        }

        private static func meal(hour: Int) -> SyncedMeal {
            let eatenAt = Date(timeIntervalSince1970: 1_767_225_600 + Double(hour) * 3600)
            return SyncedMeal(
                id: UUID(), eatenAt: eatenAt, eatenUtcOffsetSeconds: 32_400, sentAt: eatenAt,
                sentTimeZone: TimeZone(secondsFromGMT: 32_400) ?? .current,
                entryMethod: .picked(sentTextId: nil),
                photoIds: [UUID()])
        }

        private static func estimated(_ meal: SyncedMeal) -> [SyncChange] {
            [.meal(meal), .mealEstimationStatus(.init(mealId: meal.id, status: .estimated))]
        }

        private static func dish(_ name: String, in meal: SyncedMeal) -> SyncedDish {
            SyncedDish(
                id: UUID(), mealId: meal.id, name: name,
                quantity: .init(value: 1, unit: "杯", source: .estimated), positionInMeal: 0,
                version: 1)
        }

        fileprivate static func withIngredient(_ dish: SyncedDish) -> [SyncChange] {
            [
                .dish(dish),
                .ingredient(
                    SyncedIngredient(
                        id: UUID(), dishId: dish.id, name: "材料", quantity: 100,
                        quantitySource: .estimated, unit: "g", edibleGramsPerUnit: 1,
                        positionInDish: 0, nutrientSource: .estimated,
                        nutrients: ["energy_kcal": 100])),
            ]
        }
    }
}
