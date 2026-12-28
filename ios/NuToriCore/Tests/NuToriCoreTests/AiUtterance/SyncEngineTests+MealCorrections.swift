import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("返事と一緒に当たった食事の直しを、元に戻す")
    struct UndoMealCorrections {
        static let replyId = UUID(uuidString: "00000000-0000-4000-8000-0000000000a1")!
        static let misoSoupId = UUID(uuidString: "00000000-0000-4000-8000-0000000000d2")!

        let store: SyncBoxMock<RecordCacheMock>
        let engine: SyncEngine

        init() async throws {
            store = try await DishWrites.seededStore()
            engine = .fixture(store: store, transport: .sync())
            try await store.apply(
                SyncBoxResult(changes: [
                    .mealEstimationStatus(.init(mealId: DishWrites.mealId, status: .estimated)),
                    .dish(
                        SyncedDish(
                            id: Self.misoSoupId, mealId: DishWrites.mealId, name: "豚汁",
                            quantity: .init(value: 1, unit: "杯", source: .estimated),
                            positionInMeal: 1, version: 2)),
                ]))
        }

        private let doubledOyakodon = MealCorrection(
            mealId: DishWrites.mealId, dishId: DishWrites.dishId, name: "親子丼",
            change: .dishQuantity(.init(unit: "杯", from: 0.5, to: 1)))
        private let renamedMisoSoup = MealCorrection(
            mealId: DishWrites.mealId, dishId: UndoMealCorrections.misoSoupId, name: "味噌汁",
            change: .dishName(to: "豚汁"))

        private func ingredientCorrection(
            _ ingredientId: UUID, _ name: String, _ quantity: MealCorrection.Quantity
        ) -> MealCorrection {
            MealCorrection(
                mealId: DishWrites.mealId, dishId: DishWrites.dishId, name: name,
                change: .ingredientQuantity(
                    .init(ingredientId: ingredientId, dishName: "親子丼"), quantity))
        }

        private func receiveReply(_ corrections: [MealCorrection]) async throws {
            try await store.apply(
                SyncBoxResult(changes: [
                    .aiUtterance(
                        SyncedAiUtterance(
                            id: Self.replyId, body: "直しました。", sentTextId: UUID(),
                            mealIds: [DishWrites.mealId], mealCorrections: corrections))
                ]))
        }

        private func undo() async throws -> UserEdit.Outcome {
            try await engine.apply(.undoMealCorrections(aiUtteranceId: Self.replyId), in: .gmt)
        }

        private var isUndone: Bool {
            store.cache.aiUtterances[Self.replyId]?.mealCorrectionsUndone == true
        }

        private func queuedWrites() throws -> [SyncWrite] {
            try store.entries.map { entry in
                try #require(store.recordKinds.first { $0.name == entry.kind }?.writes)
                    .syncWrite(for: entry)
            }
        }

        @Test("量を前の値に戻す書き込み、元に戻す書き込みの順に入れ、量と返事をその場で変えること")
        func restoresQuantityThenUndoes() async throws {
            try await receiveReply([doubledOyakodon])

            #expect(try await undo() == .written(recordCount: 1))

            #expect(store.cache.dishes[DishWrites.dishId]?.quantity?.value == 0.5)
            #expect(store.cache.ingredients[DishWrites.riceId]?.quantity == 100)
            #expect(isUndone)
            let writes = try queuedWrites()
            try #require(writes.count == 2)
            #expect(
                writes == [
                    .updateDish(
                        writeId: writes[0].writeId,
                        correction: DishCorrection(
                            id: DishWrites.dishId, name: "親子丼",
                            quantity: .init(
                                value: 0.5,
                                proportionedIngredients: [
                                    .init(ingredientId: DishWrites.riceId, quantity: 100),
                                    .init(ingredientId: DishWrites.chickenId, quantity: 40),
                                ]))),
                    .undoMealCorrections(
                        writeId: writes[1].writeId, aiUtteranceId: Self.replyId),
                ])
        }

        @Test("材料の量だけを直した料理は、材料ごとに前の量へ戻すこと")
        func restoresIngredients() async throws {
            try await receiveReply([
                ingredientCorrection(
                    DishWrites.riceId, "ご飯", .init(unit: "g", from: 150, to: 200)),
                ingredientCorrection(
                    DishWrites.chickenId, "鶏もも肉", .init(unit: "g", from: 120, to: 80)),
            ])

            _ = try await undo()

            let writes = try queuedWrites()
            try #require(writes.count == 3)
            #expect(
                writes == [
                    .updateIngredient(
                        writeId: writes[0].writeId, ingredientId: DishWrites.riceId, quantity: 150),
                    .updateIngredient(
                        writeId: writes[1].writeId, ingredientId: DishWrites.chickenId,
                        quantity: 120),
                    .undoMealCorrections(
                        writeId: writes[2].writeId, aiUtteranceId: Self.replyId),
                ])
        }

        @Test("名前か削除の直しがある料理は、量の直しも含めてサーバーに任せ、端末の値を変えないこと")
        func leavesReplacedDishesToServer() async throws {
            let soupQuantity = MealCorrection(
                mealId: DishWrites.mealId, dishId: Self.misoSoupId, name: "味噌汁",
                change: .dishQuantity(.init(unit: "杯", from: 2, to: 1)))
            let deletedEgg = MealCorrection(
                mealId: DishWrites.mealId, dishId: DishWrites.dishId, name: "卵",
                change: .ingredientDeletion(.init(ingredientId: UUID(), dishName: "親子丼")))
            let deletedPickles = MealCorrection(
                mealId: DishWrites.mealId, dishId: UUID(), name: "漬物", change: .dishDeletion)
            try await receiveReply([
                renamedMisoSoup, soupQuantity, doubledOyakodon, deletedEgg, deletedPickles,
            ])

            #expect(try await undo() == .written(recordCount: 1))

            let writes = try queuedWrites()
            #expect(
                writes == [
                    .undoMealCorrections(
                        writeId: try #require(writes.first).writeId, aiUtteranceId: Self.replyId)
                ])
            #expect(store.cache.dishes[Self.misoSoupId]?.name == "豚汁")
            #expect(store.cache.dishes[DishWrites.dishId]?.quantity?.value == 1)
            #expect(isUndone)
        }

        @Test("使う人があとから変えた量は戻さず、残りを元に戻すこと")
        func keepsQuantityChangedLater() async throws {
            try await receiveReply([doubledOyakodon, renamedMisoSoup])
            _ = try await engine.apply(
                .correctDishQuantity(DishWrites.dish(in: store), to: 3), in: .gmt)

            #expect(try await undo() == .written(recordCount: 1))

            #expect(store.cache.dishes[DishWrites.dishId]?.quantity?.value == 3)
            #expect(store.entries.map(\.kind) == [.dish, .aiUtterance])
        }

        @Test("続けて2度元に戻しても、1度しか書かないこと")
        func undoesOnce() async throws {
            try await receiveReply([doubledOyakodon])
            _ = try await undo()

            #expect(try await undo() == .unwritten)

            #expect(store.entries.count == 2)
            #expect(store.cache.dishes[DishWrites.dishId]?.quantity?.value == 0.5)
        }

        @Test("戻せるものが残っていなければ、何も書かないこと")
        func writesNothingWithoutStandingCorrection() async throws {
            try await receiveReply([doubledOyakodon])
            _ = try await engine.apply(
                .correctDishQuantity(DishWrites.dish(in: store), to: 3), in: .gmt)

            #expect(try await undo() == .unwritten)

            #expect(!isUndone)
            #expect(store.entries.map(\.kind) == [.dish])
        }

        @Test("返事が無ければ、無い記録のエラーを投げること")
        func throwsForUnknownReply() async throws {
            await #expect(throws: SyncEngine.UnknownRecordError(recordId: Self.replyId)) {
                try await undo()
            }
        }
    }
}
