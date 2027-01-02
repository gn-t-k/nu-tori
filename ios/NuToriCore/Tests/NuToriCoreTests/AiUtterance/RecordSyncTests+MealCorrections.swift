import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncTests {
    @Suite("サーバーが、返事と一緒に食事を直したとき")
    struct MealCorrections {
        static let mealId = UUID()
        static let dishId = UUID()

        private static func dish(_ name: String, quantity: Double) -> SyncChange {
            .dish(
                SyncedDish(
                    id: dishId, mealId: mealId, name: name,
                    quantity: .init(value: quantity, unit: "杯", source: .estimated),
                    positionInMeal: 0, version: 1))
        }

        private static func rice(quantity: Double) -> SyncChange {
            .ingredient(
                SyncedIngredient(
                    id: dishId, dishId: dishId, name: "ご飯", quantity: quantity,
                    quantitySource: .estimated, unit: "g", edibleGramsPerUnit: 1,
                    positionInDish: 0, nutrientSource: .estimated,
                    nutrients: ["energy_kcal": 150]))
        }

        private static func deviceAfterReply(
            _ change: MealCorrection.Change, changes: [SyncChange]
        ) async throws -> RecordSyncDevice {
            let clock = SteppingClock()
            let correction = MealCorrection(
                mealId: mealId, dishId: dishId, name: "納豆ごはん", change: change)
            let eatenAt = try Date("2026-09-22T06:30:00+09:00", strategy: .iso8601)
            let device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(
                        records: [
                            .meal(
                                SyncedMeal(
                                    id: mealId, eatenAt: eatenAt, eatenUtcOffsetSeconds: 32_400,
                                    sentAt: eatenAt,
                                    sentTimeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
                                    entryMethod: .usualDish, photoIds: [])),
                            .mealEstimationStatus(.init(mealId: mealId, status: .estimated)),
                            dish("納豆ごはん", quantity: 1), rice(quantity: 200),
                        ],
                        startedOn: RecordSyncDevice.startedOn,
                        estimateDish: { _, _ in
                            .init(
                                quantity: .init(value: 1, unit: "杯", source: .estimated),
                                ingredients: [])
                        },
                        answerSentText: { _ in
                            .replyCorrectingMeals(
                                "直しました。", mealIds: [mealId], [correction], changes: changes)
                        }, sentTextAnswerPulls: 1),
                    clock: clock), goals: [try .maintaining()])
            _ = try await device.recordSync.perform(.sendText(TextDraft(text: "直して")), in: .gmt)
            await device.reflection.finishedSyncs.reaches(1)
            return device
        }

        @Test("返事と一緒に届いた量で、今日の合計を出し直すこと", .timeLimit(.minutes(1)))
        func updatesTodayTotal() async throws {
            let device = try await Self.deviceAfterReply(
                .dishQuantity(.init(unit: "杯", from: 1, to: 0.5)),
                changes: [Self.dish("納豆ごはん", quantity: 0.5), Self.rice(quantity: 100)])
            await device.todayGlances.publications.reaches(1)

            #expect(device.store.cache.aiUtterances.values.map(\.body) == ["直しました。"])
            #expect(device.store.cache.dishes[Self.dishId]?.quantity?.value == 0.5)
            let today = CalendarDay(year: 2026, month: 9, day: 22)
            #expect(device.todayGlances.latest?.glance(on: today)?.remainder.text == "食べた 150 kcal")
        }

        @Test("名前の直しで始まった推定し直しを、終わるまで追いかけること", .timeLimit(.minutes(1)))
        func followsReestimation() async throws {
            let device = try await Self.deviceAfterReply(
                .dishName(to: "卵かけごはん"),
                changes: [
                    Self.dish("卵かけごはん", quantity: 1),
                    .dishEstimationStatus(.init(dishId: Self.dishId, status: .estimating)),
                ])
            #expect(
                device.store.cache.dishEstimationStatuses[Self.dishId]?.stage == .estimating)

            var syncs = device.reflection.finishedSyncs.count
            while device.store.cache.dishEstimationStatuses[Self.dishId]?.stage == .estimating {
                syncs += 1
                await device.advance(by: .seconds(3), untilFinishedSyncs: syncs)
            }

            #expect(device.store.cache.dishEstimationStatuses[Self.dishId]?.stage == .estimated)
        }

        @Test("元に戻すと、サーバーが作り直した料理が届いて前の量になり、今日の合計も戻ること", .timeLimit(.minutes(1)))
        func receivesRestoredDish() async throws {
            let device = try await Self.deviceAfterReply(
                .dishQuantity(.init(unit: "杯", from: 1, to: 0.5)),
                changes: [Self.dish("納豆ごはん", quantity: 0.5), Self.rice(quantity: 100)])
            let replyId = try #require(device.store.cache.aiUtterances.keys.first)

            _ = try await device.recordSync.perform(
                .undoMealCorrections(aiUtteranceId: replyId), in: .gmt)
            _ = try await device.recordSync.sync()
            _ = try await device.recordSync.sync()

            #expect(device.store.entries.isEmpty)
            #expect(device.store.cache.dishes[Self.dishId] == nil)
            #expect(device.store.cache.dishes.values.map(\.quantity?.value) == [1])
            #expect(device.store.cache.ingredients.values.map(\.quantity) == [200])
            #expect(device.store.cache.aiUtterances[replyId]?.mealCorrectionsUndo == .undone)
            let today = CalendarDay(year: 2026, month: 9, day: 22)
            #expect(device.todayGlances.latest?.glance(on: today)?.remainder.text == "食べた 300 kcal")
        }
    }
}
