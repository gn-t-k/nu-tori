import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncTests {
    @Suite("いつもの料理から食事を記録したとき")
    struct RecordedUsualDishMeal {
        @Suite("電波が無いとき")
        struct Offline {
            let device: RecordSyncDevice
            let source: UsualDishSource
            let recordedAt: Date

            init() async throws {
                let clock = SteppingClock()
                source = try UsualDishSource()
                device = try RecordSyncDevice(
                    clock: clock,
                    server: .passing(
                        .init(
                            records: [], startedOn: RecordSyncDevice.startedOn, connection: .offline
                        ),
                        clock: clock),
                    goals: [try .maintaining()])
                try await device.store.apply(SyncBoxResult(changes: source.records))
                recordedAt = try Date("2026-09-22T07:30:00+09:00", strategy: .iso8601)
            }

            @Test("その場で、写真の無い食事と、元と ID だけが違う料理と材料がキャッシュに当たること")
            func copiesIntoCache() async throws {
                let outcome = try await device.recordSync.perform(
                    .recordUsualDishMeal(try device.selectingAll(), recordedAt: recordedAt),
                    in: try #require(TimeZone(identifier: "Asia/Tokyo")))

                let cache = device.store.cache
                let meal = try #require(cache.meals.values.first { $0.entry == .usualDish })
                let dish = try #require(cache.dishes.values.first { $0.mealId == meal.id })
                let ingredients = cache.ingredients.values.filter { $0.dishId == dish.id }
                #expect(outcome == .written(recordCount: 1))
                #expect(meal.eatenAt == recordedAt)
                #expect(meal.sentAt == recordedAt)
                #expect(meal.eatenUtcOffsetSeconds == 32_400)
                #expect(meal.photoIds.isEmpty)
                #expect(dish.id != source.dishId)
                #expect(dish.name == "プロテイン")
                #expect(dish.quantity == Dish.Quantity(value: 30, unit: "g", source: .corrected))
                #expect(ingredients.map(\.id) != [source.ingredientId])
                #expect(
                    ingredients.map { [$0.name, "\($0.quantity)", "\($0.nutrients)"] }
                        == [["ホエイプロテイン", "30.0", "\([Nutrient.energyKcal: 400.0])"]])
            }

            @Test("入れた栄養は写し、使う人が足した材料であることは写さないこと")
            func copiesEnteredNutrientsOnly() async throws {
                _ = try await device.recordSync.perform(
                    .recordUsualDishMeal(try device.selectingAll(), recordedAt: recordedAt),
                    in: try #require(TimeZone(identifier: "Asia/Tokyo")))

                let copy = try #require(
                    device.store.cache.ingredients.values.first { $0.id != source.ingredientId })
                #expect(copy.nutrientSource == .entered(basisGrams: 30))
                #expect(!copy.addedByUser)
            }

            @Test("推定の状態が届く前から、推定できた食事として元と同じ kcal を出すこと")
            func showsAsEstimated() async throws {
                _ = try await device.recordSync.perform(
                    .recordUsualDishMeal(try device.selectingAll(), recordedAt: recordedAt),
                    in: try #require(TimeZone(identifier: "Asia/Tokyo")))

                let cards = device.mealCards(recordedOnThisDevice: true)
                let copy = try #require(cards.first { $0.meal.entry == .usualDish })
                let original = try #require(cards.first { $0.meal.id == source.mealId })
                #expect(copy.state == .estimated)
                #expect(copy.nutrition == original.nutrition)
                #expect(copy.contents.dishes.map(\.progress) == [.settled])
            }
        }

        @Suite("ほかの端末で元の料理の量を直したあと、古いキャッシュのまま記録したとき")
        struct SourceQuantityCorrectedElsewhere {
            let device: RecordSyncDevice
            let otherDevice: RecordSyncDevice
            let source: UsualDishSource

            init() async throws {
                let clock = SteppingClock()
                source = try UsualDishSource()
                let server = FakeSyncServerProbe.passing(
                    .init(records: source.records, startedOn: RecordSyncDevice.startedOn),
                    clock: clock)
                device = try RecordSyncDevice(
                    clock: clock, server: server, goals: [try .maintaining()])
                otherDevice = try RecordSyncDevice(
                    clock: clock, server: server, goals: [try .maintaining()])
                _ = try await device.recordSync.sync()
                _ = try await otherDevice.recordSync.sync()
                let sourceDish = try #require(otherDevice.store.cache.dishes[source.dishId])
                _ = try await otherDevice.recordSync.perform(
                    .correctDishQuantity(sourceDish, to: 45), in: .gmt)
                await otherDevice.reflection.finishedSyncs.reaches(2)
            }

            @Test("送って取りに行くと、写しの料理と材料が同じ ID のまま、サーバーが写した今の値に置き換わること")
            func replacedByServerCopy() async throws {
                _ = try await device.recordSync.perform(
                    .recordUsualDishMeal(
                        try device.selectingAll(),
                        recordedAt: try Date("2026-09-22T07:30:00+09:00", strategy: .iso8601)),
                    in: try #require(TimeZone(identifier: "Asia/Tokyo")))
                let mealId = try #require(
                    device.store.cache.meals.values.first { $0.entry == .usualDish }?.id)
                let copiedDishIds = device.store.cache.dishes.values.filter { $0.mealId == mealId }
                    .map(\.id)
                await device.reflection.finishedSyncs.reaches(2)

                let cache = device.store.cache
                let dish = try #require(cache.dishes.values.first { $0.mealId == mealId })
                let ingredients = cache.ingredients.values.filter { $0.dishId == dish.id }
                #expect(copiedDishIds == [dish.id])
                #expect(cache.dishes.values.filter { $0.mealId == mealId }.count == 1)
                #expect(dish.quantity == Dish.Quantity(value: 45, unit: "g", source: .corrected))
                #expect(ingredients.map(\.quantity) == [45])
                #expect(cache.estimationStatuses[mealId] == .estimated)
                #expect(try await device.store.pendingEntries().isEmpty)
                #expect(device.reflection.rejectedWrites.isEmpty)
            }
        }

        @Suite("ほかの端末で元の料理を消したあと、古いキャッシュのまま記録したとき")
        struct SourceDeletedElsewhere {
            let device: RecordSyncDevice
            let recordedAt: Date

            init() async throws {
                let clock = SteppingClock()
                let source = try UsualDishSource()
                let server = FakeSyncServerProbe.passing(
                    .init(records: source.records, startedOn: RecordSyncDevice.startedOn),
                    clock: clock)
                device = try RecordSyncDevice(
                    clock: clock, server: server, goals: [try .maintaining()])
                let otherDevice = try RecordSyncDevice(
                    clock: clock, server: server, goals: [try .maintaining()])
                _ = try await device.recordSync.sync()
                _ = try await otherDevice.recordSync.sync()
                let sourceDish = try #require(otherDevice.store.cache.dishes[source.dishId])
                _ = try await otherDevice.recordSync.perform(.deleteDish(sourceDish), in: .gmt)
                await otherDevice.reflection.finishedSyncs.reaches(2)
                recordedAt = try Date("2026-09-22T07:30:00+09:00", strategy: .iso8601)
            }

            @Test("元が変わっていたと受け付けられず、記録した時刻の食事を「記録できなかった」行にすること")
            func rejectsAsNotRecorded() async throws {
                _ = try await device.recordSync.perform(
                    .recordUsualDishMeal(try device.selectingAll(), recordedAt: recordedAt),
                    in: try #require(TimeZone(identifier: "Asia/Tokyo")))
                await device.reflection.finishedSyncs.reaches(2)

                let rejected = try #require(device.reflection.rejectedWrites.first)
                guard case .meal(let meal) = rejected.record else {
                    Issue.record("食事の行になっていない: \(rejected.record)")
                    return
                }
                #expect(rejected.reason == .sourceChanged)
                #expect(meal.entry == .usualDish)
                #expect(
                    RejectedMealLine(meal: meal).text == "7:30 の食事は、記録できませんでした。")
            }

            @Test("写しの食事・料理・材料がキャッシュから外れること")
            func removesCopy() async throws {
                _ = try await device.recordSync.perform(
                    .recordUsualDishMeal(try device.selectingAll(), recordedAt: recordedAt),
                    in: try #require(TimeZone(identifier: "Asia/Tokyo")))
                await device.reflection.finishedSyncs.reaches(2)

                let cache = device.store.cache
                #expect(cache.meals.values.filter { $0.entry == .usualDish }.isEmpty)
                #expect(cache.dishes.isEmpty)
                #expect(cache.ingredients.isEmpty)
                #expect(try await device.store.pendingEntries().isEmpty)
            }
        }

        @Suite("サーバーが削除の印を残さずに受け付けなかったとき")
        struct RejectedWithoutDeletion {
            let device: RecordSyncDevice
            let recordedAt: Date

            init() async throws {
                let clock = SteppingClock()
                let source = try UsualDishSource()
                device = try RecordSyncDevice(
                    clock: clock,
                    server: .passing(
                        .init(
                            records: source.records, startedOn: RecordSyncDevice.startedOn,
                            writePolicies: [RecordKindName.meal.serverName: .reject]),
                        clock: clock),
                    goals: [try .maintaining()])
                _ = try await device.recordSync.sync()
                recordedAt = try Date("2026-09-22T07:30:00+09:00", strategy: .iso8601)
            }

            @Test("記録した時刻の食事を「記録できなかった」行にし、写しの食事・料理・材料をキャッシュから外すこと")
            func removesCopyAndShowsRejectedLine() async throws {
                let sourceDishIds = Set(device.store.cache.dishes.keys)
                let sourceIngredientIds = Set(device.store.cache.ingredients.keys)
                _ = try await device.recordSync.perform(
                    .recordUsualDishMeal(try device.selectingAll(), recordedAt: recordedAt),
                    in: try #require(TimeZone(identifier: "Asia/Tokyo")))
                await device.reflection.finishedSyncs.reaches(2)

                let rejected = try #require(device.reflection.rejectedWrites.first)
                guard case .meal(let meal) = rejected.record else {
                    Issue.record("食事の行になっていない: \(rejected.record)")
                    return
                }
                let cache = device.store.cache
                #expect(rejected.reason == .outOfRange)
                #expect(meal.entry == .usualDish)
                #expect(cache.meals.values.filter { $0.entry == .usualDish }.isEmpty)
                #expect(Set(cache.dishes.keys) == sourceDishIds)
                #expect(Set(cache.ingredients.keys) == sourceIngredientIds)
                #expect(try await device.store.pendingEntries().isEmpty)
            }
        }
    }
}
