import Foundation
import NuToriCore
import NuToriTestSupport
import Testing

extension HealthSyncEngineTests {
    @Suite("ヘルスケアの料理ごとの判断")
    struct DishNutrition {
        static let mealId = HealthSyncEngineTests.Nutrition.mealId
        static let dishId = HealthSyncEngineTests.Nutrition.dishId

        @Suite("書き出しの途中で、もう一度書き出すとき")
        struct OverlappingExports {
            let store: SyncBoxMock<RecordCacheMock>
            let healthStore: HealthStoreMock
            let engine: HealthSyncEngine

            init() throws {
                store = try SyncBoxMock<RecordCacheMock>.withEstimatedDish()
                healthStore = .ok()
                engine = .fixture(healthStore: healthStore, store: store)
            }

            @Test("同じ料理を同じ版で二度書かないこと")
            func writesOnce() async throws {
                healthStore.beforeWritingNutrition { [engine] in
                    healthStore.beforeWritingNutrition {}
                    Task { try? await engine.exportNutrition() }
                    for _ in 0..<100 { await Task.yield() }
                }
                try await engine.exportNutrition()
                try await engine.exportNutrition()

                #expect(healthStore.nutritionWrites.map(\.syncId) == [DishNutrition.dishId])
            }

            @Test("途中で版の上がった料理は、次の書き出しで書くこと")
            func writesRevisionMadeDuringExport() async throws {
                healthStore.beforeWritingNutrition { [store] in
                    healthStore.beforeWritingNutrition {}
                    store.cache.putDish(version: 2, energyKcal: 200)
                }
                async let first: Void = engine.exportNutrition()
                async let second: Void = engine.exportNutrition()
                _ = try await (first, second)
                try await engine.exportNutrition()

                #expect(healthStore.nutritionWrites.map(\.syncVersion) == [1, 2])
            }
        }

        @Suite("推定し直しをしていない料理（料理ごとの推定の状態が無い）のとき")
        struct WithoutDishStatus {
            let healthStore: HealthStoreMock
            let engine: HealthSyncEngine

            init() throws {
                let store = try SyncBoxMock<RecordCacheMock>.withEstimatedDish()
                healthStore = .ok()
                engine = .fixture(healthStore: healthStore, store: store)
            }

            @Test("書くこと")
            func exports() async throws {
                try await engine.exportNutrition()

                #expect(healthStore.nutritionWrites.map(\.syncId) == [DishNutrition.dishId])
            }
        }

        @Suite("料理ごとの推定の状態が推定できたとき")
        struct DishEstimated {
            let healthStore: HealthStoreMock
            let engine: HealthSyncEngine

            init() throws {
                let store = try SyncBoxMock<RecordCacheMock>.withEstimatedDish()
                store.cache.write(.estimated, forDishId: DishNutrition.dishId)
                healthStore = .ok()
                engine = .fixture(healthStore: healthStore, store: store)
            }

            @Test("書くこと")
            func exports() async throws {
                try await engine.exportNutrition()

                #expect(healthStore.nutritionWrites.map(\.syncId) == [DishNutrition.dishId])
            }
        }

        @Suite("量の無い料理に、栄養を数字で入れたとき")
        struct EnteredWithoutQuantity {
            let healthStore: HealthStoreMock
            let engine: HealthSyncEngine

            init() throws {
                let store = try SyncBoxMock<RecordCacheMock>.withEstimatedDish()
                store.cache.upsert(
                    Dish.fixture(
                        id: DishNutrition.dishId, mealId: DishNutrition.mealId, quantity: nil,
                        version: 2))
                store.cache.write(.estimated, forDishId: DishNutrition.dishId)
                healthStore = .ok()
                engine = .fixture(healthStore: healthStore, store: store)
            }

            @Test("書くこと")
            func exports() async throws {
                try await engine.exportNutrition()

                #expect(healthStore.nutritionWrites.map(\.syncId) == [DishNutrition.dishId])
            }
        }

        @Suite("料理ごとの推定の状態が推定中のとき")
        struct DishEstimating {
            let healthStore: HealthStoreMock
            let engine: HealthSyncEngine

            init() throws {
                let store = try SyncBoxMock<RecordCacheMock>.withEstimatedDish()
                store.cache.write(.estimating, forDishId: DishNutrition.dishId)
                healthStore = .ok()
                engine = .fixture(healthStore: healthStore, store: store)
            }

            @Test("書かないこと")
            func doesNotExport() async throws {
                try await engine.exportNutrition()

                #expect(healthStore.nutritionWrites.isEmpty)
            }
        }

        @Suite("料理ごとの推定の状態が翌日に推定のとき")
        struct DishDeferredToNextDay {
            let healthStore: HealthStoreMock
            let engine: HealthSyncEngine

            init() throws {
                let store = try SyncBoxMock<RecordCacheMock>.withEstimatedDish()
                store.cache.write(.deferredToNextDay, forDishId: DishNutrition.dishId)
                healthStore = .ok()
                engine = .fixture(healthStore: healthStore, store: store)
            }

            @Test("書かないこと")
            func doesNotExport() async throws {
                try await engine.exportNutrition()

                #expect(healthStore.nutritionWrites.isEmpty)
            }
        }

        @Suite("料理なし食事に足した料理の推定し直しが通ったとき")
        struct DishAddedToMealWithoutDishes {
            let healthStore: HealthStoreMock
            let engine: HealthSyncEngine

            init() throws {
                let store = try SyncBoxMock<RecordCacheMock>.ok()
                try store.cache.putMeal(status: .noDishes)
                store.cache.putDish(version: 2, energyKcal: 200)
                store.cache.write(.estimated, forDishId: DishNutrition.dishId)
                healthStore = .ok()
                engine = .fixture(healthStore: healthStore, store: store)
            }

            @Test("食事の推定の状態は見ずに書くこと")
            func exports() async throws {
                try await engine.exportNutrition()

                #expect(healthStore.nutritionWrites.map(\.syncId) == [DishNutrition.dishId])
            }
        }

        @Suite("推定できなかった食事に足した料理の推定し直しが通ったとき")
        struct DishAddedToMealFailed {
            let healthStore: HealthStoreMock
            let engine: HealthSyncEngine

            init() throws {
                let store = try SyncBoxMock<RecordCacheMock>.ok()
                try store.cache.putMeal(status: .failed)
                store.cache.putDish(version: 2, energyKcal: 200)
                store.cache.write(.estimated, forDishId: DishNutrition.dishId)
                healthStore = .ok()
                engine = .fixture(healthStore: healthStore, store: store)
            }

            @Test("食事の推定の状態は見ずに書くこと")
            func exports() async throws {
                try await engine.exportNutrition()

                #expect(healthStore.nutritionWrites.map(\.syncId) == [DishNutrition.dishId])
            }
        }

        @Suite("量が無い料理のとき")
        struct DishWithoutQuantity {
            let healthStore: HealthStoreMock
            let engine: HealthSyncEngine

            init() throws {
                let store = try SyncBoxMock<RecordCacheMock>.withEstimatedDish()
                store.cache.upsert(
                    Dish.fixture(
                        id: DishNutrition.dishId, mealId: DishNutrition.mealId, quantity: nil))
                healthStore = .ok()
                engine = .fixture(healthStore: healthStore, store: store)
            }

            @Test("書かないこと")
            func doesNotExport() async throws {
                try await engine.exportNutrition()

                #expect(healthStore.nutritionWrites.isEmpty)
            }
        }

        @Suite("料理なしの食事に料理を足して、推定し直しを待つとき")
        struct DishAddedToMealWithoutDishesAwaitingEstimation {
            let store: SyncBoxMock<RecordCacheMock>
            let healthStore: HealthStoreMock
            let engine: HealthSyncEngine

            init() async throws {
                store = try .ok()
                try store.cache.putMeal(status: .noDishes)
                store.cache.upsert(
                    Dish.fixture(
                        id: DishNutrition.dishId, mealId: DishNutrition.mealId, quantity: nil))
                store.cache.write(.estimating, forDishId: DishNutrition.dishId)
                healthStore = .ok()
                engine = .fixture(healthStore: healthStore, store: store)
                try await engine.exportNutrition()
            }

            @Test("待つあいだは書かないこと")
            func doesNotWriteWhileWaiting() {
                #expect(healthStore.nutritionWrites.isEmpty)
                #expect(store.healthDishWrites.isEmpty)
            }

            @Suite("推定し直しが通ったとき")
            struct Estimated {
                let store: SyncBoxMock<RecordCacheMock>
                let healthStore: HealthStoreMock
                let engine: HealthSyncEngine

                init() async throws {
                    let waiting = try await DishAddedToMealWithoutDishesAwaitingEstimation()
                    store = waiting.store
                    healthStore = waiting.healthStore
                    engine = waiting.engine
                    store.cache.putDish(version: 2, energyKcal: 300)
                    store.cache.write(.estimated, forDishId: DishNutrition.dishId)
                }

                @Test("書くこと")
                func exports() async throws {
                    try await engine.exportNutrition()

                    #expect(healthStore.nutritionWrites.map(\.syncVersion) == [2])
                    #expect(store.healthDishWrites == [DishNutrition.dishId: 2])
                }
            }
        }

        @Suite("書いた料理の名前を直して、推定し直しを待つとき")
        struct RenamedWrittenDish {
            let store: SyncBoxMock<RecordCacheMock>
            let healthStore: HealthStoreMock
            let engine: HealthSyncEngine

            init() async throws {
                store = try .withEstimatedDish()
                healthStore = .ok()
                engine = .fixture(healthStore: healthStore, store: store)
                try await engine.exportNutrition()
                store.cache.putDish(version: 2, energyKcal: 200)
                store.cache.write(.estimating, forDishId: DishNutrition.dishId)
            }

            @Test("待つあいだは書き直さず、前に書いた栄養を残すこと")
            func keepsWrittenWhileWaiting() async throws {
                try await engine.exportNutrition()

                #expect(healthStore.nutritionWrites.map(\.syncVersion) == [1])
                #expect(healthStore.nutritionDeletions.isEmpty)
                #expect(store.healthDishWrites == [DishNutrition.dishId: 1])
            }

            @Suite("待つあいだに書き出してから、推定し直しが通ったとき")
            struct Estimated {
                let store: SyncBoxMock<RecordCacheMock>
                let healthStore: HealthStoreMock
                let engine: HealthSyncEngine

                init() async throws {
                    let renamed = try await RenamedWrittenDish()
                    store = renamed.store
                    healthStore = renamed.healthStore
                    engine = renamed.engine
                    try await engine.exportNutrition()
                    store.cache.putDish(version: 3, energyKcal: 400)
                    store.cache.write(.estimated, forDishId: DishNutrition.dishId)
                }

                @Test("上がった版で書き直すこと")
                func rewrites() async throws {
                    try await engine.exportNutrition()

                    #expect(healthStore.nutritionWrites.map(\.syncVersion) == [1, 3])
                    #expect(store.healthDishWrites == [DishNutrition.dishId: 3])
                }
            }

            @Suite("推定し直しが通らず材料が無くなったとき")
            struct Failed {
                let store: SyncBoxMock<RecordCacheMock>
                let healthStore: HealthStoreMock
                let engine: HealthSyncEngine

                init() async throws {
                    let renamed = try await RenamedWrittenDish()
                    store = renamed.store
                    healthStore = renamed.healthStore
                    engine = renamed.engine
                    store.cache.remove(ingredientId: DishNutrition.dishId)
                    store.cache.write(.failed, forDishId: DishNutrition.dishId)
                }

                @Test("ヘルスケアから消して控えも消すこと")
                func deletes() async throws {
                    try await engine.exportNutrition()

                    #expect(healthStore.nutritionDeletions == [DishNutrition.dishId])
                    #expect(store.healthDishWrites.isEmpty)
                }
            }

            @Suite("推定し直しが通らず、自分で足した材料だけが残ったとき")
            struct FailedKeepingAddedIngredient {
                @Test("残った材料の値に、上がった版で書き直すこと")
                func rewrites() async throws {
                    let renamed = try await RenamedWrittenDish()
                    let store = renamed.store
                    store.cache.remove(ingredientId: DishNutrition.dishId)
                    store.cache.upsert(
                        Ingredient.fixture(
                            dishId: DishNutrition.dishId, nutrientSource: .entered(basisGrams: 100),
                            nutrients: [.energyKcal: 60], addedByUser: true))
                    store.cache.upsert(
                        Dish.fixture(
                            id: DishNutrition.dishId,
                            mealId: HealthSyncEngineTests.Nutrition.mealId,
                            quantity: nil, version: 4))
                    store.cache.write(.failed, forDishId: DishNutrition.dishId)

                    try await renamed.engine.exportNutrition()

                    #expect(renamed.healthStore.nutritionWrites.map(\.syncVersion) == [1, 4])
                    #expect(store.healthDishWrites == [DishNutrition.dishId: 4])
                }
            }
        }

        @Suite("書いた料理の削除の印が届いて、料理と材料が無くなったとき")
        struct DishDeletionMarkArrived {
            let store: SyncBoxMock<RecordCacheMock>
            let healthStore: HealthStoreMock
            let engine: HealthSyncEngine

            init() async throws {
                store = try .withEstimatedDish()
                healthStore = .ok()
                engine = .fixture(healthStore: healthStore, store: store)
                try await engine.exportNutrition()
                store.cache.remove(dishId: DishNutrition.dishId)
                store.cache.remove(ingredientId: DishNutrition.dishId)
            }

            @Test("ヘルスケアから消して、控えも消すこと")
            func deletes() async throws {
                try await engine.exportNutrition()

                #expect(healthStore.nutritionDeletions == [DishNutrition.dishId])
                #expect(store.healthDishWrites.isEmpty)
            }
        }
    }
}
