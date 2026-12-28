import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("返事が示した食事の直し方をまとめて当てる")
    struct MealCorrections {
        static let misoSoupId = UUID(uuidString: "00000000-0000-4000-8000-0000000000d2")!

        let store: SyncBoxMock<RecordCacheMock>
        let transport: ClientTransportMock
        let engine: SyncEngine

        init() async throws {
            store = try await DishWrites.seededStore()
            try await store.apply(
                SyncBoxResult(changes: [
                    .mealEstimationStatus(.init(mealId: DishWrites.mealId, status: .estimated)),
                    .dish(
                        SyncedDish(
                            id: Self.misoSoupId, mealId: DishWrites.mealId, name: "味噌汁",
                            quantity: .init(value: 1, unit: "杯", source: .estimated),
                            positionInMeal: 1, version: 1)),
                ]))
            transport = .sync()
            engine = .fixture(store: store, transport: transport)
        }

        private let halved = MealCorrection.dishQuantity(
            dishId: DishWrites.dishId, name: "親子丼", change: .init(unit: "杯", from: 1, to: 0.5))
        private let deletedMisoSoup = MealCorrection.dishDeletion(
            dishId: MealCorrections.misoSoupId, name: "味噌汁")

        private func sentWrites() async throws -> [SyncWrite] {
            _ = try await engine.sync()
            return try transport.pushBodies.flatMap(\.writes)
        }

        @Test("食事の画面で直したときと同じ書き込みを順に入れ、比例させた材料と合わせてその場で当てること")
        func enqueuesSameWritesAsManualEdits() async throws {
            let outcome = try await engine.apply(
                .applyMealCorrections([halved, deletedMisoSoup]), in: .gmt)

            #expect(outcome == .written(recordCount: 2))
            #expect(store.cache.dishes[DishWrites.dishId]?.quantity?.value == 0.5)
            #expect(store.cache.ingredients[DishWrites.riceId]?.quantity == 100)
            #expect(store.cache.dishes[Self.misoSoupId] == nil)
            let writes = try await sentWrites()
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
                    .deleteDish(writeId: writes[1].writeId, dishId: Self.misoSoupId),
                ])
        }

        @Test("料理の名前、材料の量と削除も、それぞれの書き込みにすること")
        func enqueuesNameAndIngredients() async throws {
            let outcome = try await engine.apply(
                .applyMealCorrections([
                    .ingredientQuantity(
                        ingredientId: DishWrites.riceId, name: "ご飯",
                        change: .init(unit: "g", from: 200, to: 250)),
                    .ingredientDeletion(ingredientId: DishWrites.chickenId, name: "鶏もも肉"),
                    .dishName(dishId: Self.misoSoupId, name: "味噌汁", toName: "豚汁"),
                ]), in: .gmt)

            #expect(outcome == .written(recordCount: 3))
            let writes = try await sentWrites()
            try #require(writes.count == 3)
            #expect(
                writes == [
                    .updateIngredient(
                        writeId: writes[0].writeId, ingredientId: DishWrites.riceId, quantity: 250),
                    .deleteIngredient(
                        writeId: writes[1].writeId, ingredientId: DishWrites.chickenId),
                    .updateDish(
                        writeId: writes[2].writeId,
                        correction: DishCorrection(id: Self.misoSoupId, name: "豚汁", quantity: nil)),
                ])
        }

        @Test("押すまでに別の値へ変わった直しと、もう無い料理の直しは当てず、残りは当てること")
        func skipsStaleCorrections() async throws {
            _ = try await engine.apply(
                .correctDishQuantity(DishWrites.dish(in: store), to: 2), in: .gmt)

            let outcome = try await engine.apply(
                .applyMealCorrections([
                    halved, .dishDeletion(dishId: UUID(), name: "漬物"), deletedMisoSoup,
                ]), in: .gmt)

            #expect(outcome == .written(recordCount: 1))
            #expect(store.cache.dishes[DishWrites.dishId]?.quantity?.value == 2)
            #expect(store.cache.dishes[Self.misoSoupId] == nil)
            #expect(store.entries.count == 2)
        }

        @Test("もう一度当てても、二重に直さず、書き込みを増やさないこと")
        func appliesOnlyOnce() async throws {
            _ = try await engine.apply(.applyMealCorrections([halved]), in: .gmt)

            let again = try await engine.apply(.applyMealCorrections([halved]), in: .gmt)

            #expect(again == .unwritten)
            #expect(store.entries.count == 1)
            #expect(store.cache.ingredients[DishWrites.riceId]?.quantity == 100)
        }
    }
}
