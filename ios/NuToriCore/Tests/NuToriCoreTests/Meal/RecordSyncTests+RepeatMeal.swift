import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncTests {
    @Suite("いつもの料理の候補に入っていない2品の食事と、同じものを記録したとき")
    struct RepeatedMeal {
        @Suite("電波が無いとき")
        struct Offline {
            let device: RecordSyncDevice
            let source: TwoDishMealSource
            let recordedAt: Date

            init() async throws {
                let clock = SteppingClock()
                source = try TwoDishMealSource()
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

            @Test("その場で、操作した時刻の写真の無い食事と、元と ID だけが違う料理がキャッシュに当たること")
            func copiesIntoCache() async throws {
                let outcome = try await device.repeatMeal(source.mealId, recordedAt: recordedAt)

                let cards = device.mealCards(recordedOnThisDevice: true)
                let copy = try #require(cards.first { $0.meal.entry == .usualDish })
                let original = try #require(cards.first { $0.meal.id == source.mealId })
                let copiedDishes = copy.contents.dishes.map(\.dish)
                #expect(outcome == .written(recordCount: 1))
                #expect(copy.meal.eatenAt == recordedAt)
                #expect(copy.meal.sentAt == recordedAt)
                #expect(copy.meal.photoIds.isEmpty)
                #expect(Set(copiedDishes.map(\.id)).isDisjoint(with: source.dishIds))
                #expect(copiedDishes.map(\.name) == ["ご飯", "味噌汁"])
                #expect(
                    copiedDishes.map(\.quantity) == original.contents.dishes.map(\.dish.quantity))
            }

            @Test("推定の状態が届く前から、推定できた食事として元と同じ kcal を出すこと")
            func showsAsEstimated() async throws {
                _ = try await device.repeatMeal(source.mealId, recordedAt: recordedAt)

                let cards = device.mealCards(recordedOnThisDevice: true)
                let copy = try #require(cards.first { $0.meal.entry == .usualDish })
                let original = try #require(cards.first { $0.meal.id == source.mealId })
                #expect(copy.state == .estimated)
                #expect(copy.nutrition == original.nutrition)
                #expect(copy.contents.totals[.energyKcal].value == 290)
            }
        }

        @Suite("つながっているとき")
        struct Online {
            let device: RecordSyncDevice
            let source: TwoDishMealSource

            init() async throws {
                let clock = SteppingClock()
                source = try TwoDishMealSource()
                device = try RecordSyncDevice(
                    clock: clock,
                    server: .passing(
                        .init(records: source.records, startedOn: RecordSyncDevice.startedOn),
                        clock: clock),
                    goals: [try .maintaining()])
                _ = try await device.recordSync.sync()
            }

            @Test("サーバーが受け付け、2品の食事が残り、送り待ちが空になること")
            func isAcceptedByServer() async throws {
                _ = try await device.repeatMeal(
                    source.mealId,
                    recordedAt: try Date("2026-09-22T07:30:00+09:00", strategy: .iso8601))
                await device.reflection.finishedSyncs.reaches(2)

                let copy = try #require(
                    device.mealCards(recordedOnThisDevice: false)
                        .first { $0.meal.entry == .usualDish })
                #expect(copy.contents.dishes.map(\.dish.name) == ["ご飯", "味噌汁"])
                #expect(device.store.cache.estimationStatuses[copy.meal.id] == .estimated)
                #expect(try await device.store.pendingEntries().isEmpty)
                #expect(device.reflection.rejectedWrites.isEmpty)
            }
        }
    }
}

extension RecordSyncDevice {
    fileprivate func repeatMeal(_ mealId: UUID, recordedAt: Date) async throws
        -> UserEdit.Outcome
    {
        let card = try #require(
            mealCards(recordedOnThisDevice: false).first { $0.meal.id == mealId })
        return try await recordSync.perform(
            .recordUsualDishMeal(
                UsualDishSelection(
                    candidates: [], filtered: false,
                    repeated: try #require(MealRepeat(of: card)).dishes),
                recordedAt: recordedAt),
            in: try #require(TimeZone(identifier: "Asia/Tokyo")))
    }
}
