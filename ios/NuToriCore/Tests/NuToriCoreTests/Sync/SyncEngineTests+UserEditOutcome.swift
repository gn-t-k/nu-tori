import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("編集を書いたかを答える")
    struct UserEditOutcome {
        @Suite("食事の時刻を、今と同じ時刻に直したとき")
        struct SameMealTime {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine
            let card: MealCard

            init() async throws {
                store = try await DishWrites.seededStore()
                engine = .fixture(store: store, transport: .sync())
                card = try DishWrites.card(in: store)
            }

            @Test("送り待ちに入れずに、1件書いたと答えること")
            func answersWritten() async throws {
                let outcome = try await engine.apply(
                    .correctMealTime(card, eatenAt: card.meal.eatenAt), in: .gmt)

                #expect(outcome == .written(recordCount: 1))
                #expect(store.entries.isEmpty)
            }
        }

        @Suite("画面の写しがキャッシュより古く、キャッシュと同じ値に直したとき")
        struct CorrectingToCachedValue {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine

            init() async throws {
                store = try await DishWrites.seededStore()
                engine = .fixture(store: store, transport: .sync())
            }

            @Test("料理の名前は、送り待ちに入れずに、1件書いたと答えること")
            func answersWrittenForDishName() async throws {
                let shown = try DishWrites.dish(in: store).with(name: "カツ丼")

                let outcome = try await engine.apply(.renameDish(shown, to: "親子丼"), in: .gmt)

                #expect(outcome == .written(recordCount: 1))
                #expect(store.entries.isEmpty)
            }

            @Test("料理の量は、送り待ちに入れずに、1件書いたと答えること")
            func answersWrittenForDishQuantity() async throws {
                let shown = try DishWrites.dish(in: store).with(quantity: 2)

                let outcome = try await engine.apply(.correctDishQuantity(shown, to: 1), in: .gmt)

                #expect(outcome == .written(recordCount: 1))
                #expect(store.entries.isEmpty)
            }

            @Test("材料の量は、送り待ちに入れずに、1件書いたと答えること")
            func answersWrittenForIngredientQuantity() async throws {
                let shown = try DishWrites.rice(in: store).with(quantity: 150)

                let outcome = try await engine.apply(
                    .correctIngredientQuantity(shown, to: 200), in: .gmt)

                #expect(outcome == .written(recordCount: 1))
                #expect(store.entries.isEmpty)
            }
        }

        @Suite("画面の写しがキャッシュと違い、画面の写しと同じ値に直したとき")
        struct CorrectingToShownValue {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine

            init() async throws {
                store = try await DishWrites.seededStore()
                engine = .fixture(store: store, transport: .sync())
            }

            @Test("料理の名前は、送り待ちに入れて、書いていないと答えること")
            func answersUnwrittenForDishName() async throws {
                let shown = try DishWrites.dish(in: store).with(name: "カツ丼")

                let outcome = try await engine.apply(.renameDish(shown, to: "カツ丼"), in: .gmt)

                #expect(outcome == .unwritten)
                #expect(store.entries.map(\.kind) == [.dish])
            }

            @Test("料理の量は、送り待ちに入れて、書いていないと答えること")
            func answersUnwrittenForDishQuantity() async throws {
                let shown = try DishWrites.dish(in: store).with(quantity: 2)

                let outcome = try await engine.apply(.correctDishQuantity(shown, to: 2), in: .gmt)

                #expect(outcome == .unwritten)
                #expect(store.entries.map(\.kind) == [.dish])
            }

            @Test("材料の量は、送り待ちに入れて、書いていないと答えること")
            func answersUnwrittenForIngredientQuantity() async throws {
                let shown = try DishWrites.rice(in: store).with(quantity: 150)

                let outcome = try await engine.apply(
                    .correctIngredientQuantity(shown, to: 150), in: .gmt)

                #expect(outcome == .unwritten)
                #expect(store.entries.map(\.kind) == [.ingredient])
            }
        }

        @Suite("編集を箱に当てられなかったとき")
        struct NotApplied {
            struct Failure: Error, Equatable {}

            let reporting: ErrorReportingSessionMock

            init() {
                reporting = .ok()
            }

            @Test("書き込みを保存の形にできなければ、送り待ちに入れず、キャッシュの保存の失敗として送ること")
            func reportsUnencodableWrite() async throws {
                let store = try SyncBoxMock<RecordCacheMock>.ok()
                let engine = SyncEngine.fixture(
                    store: store, transport: .sync(), errorReporting: reporting)

                await #expect(throws: EncodingError.self) {
                    _ = try await engine.apply(
                        .saveWeight(
                            .create(
                                kilograms: .infinity, instant: SyncEngine.fixtureNow, timeZone: .gmt
                            )), in: .gmt)
                }

                #expect(store.entries.isEmpty)
                #expect(reporting.reported == [.cacheSave])
            }

            @Test("先にキャッシュを読む設定の編集でも、キャッシュの保存の失敗として送ること")
            func reportsAfterReading() async {
                let engine = SyncEngine.fixture(
                    store: .error(Failure(), writesOnly: true), transport: .sync(),
                    errorReporting: reporting)

                await #expect(throws: Failure()) {
                    _ = try await engine.apply(.setShowsMealFeedback(true), in: .gmt)
                }

                #expect(reporting.reported == [.cacheSave])
            }

            @Test("先に読むキャッシュを読めなければ、送らずに投げること")
            func doesNotReportUnreadableCache() async throws {
                let card = try DishWrites.card(in: try await DishWrites.seededStore())
                let engine = SyncEngine.fixture(
                    store: .error(Failure()), transport: .sync(), errorReporting: reporting)

                await #expect(throws: Failure()) {
                    _ = try await engine.apply(
                        .deleteMeal(card, deletedAt: SyncEngine.fixtureNow), in: .gmt)
                }

                #expect(reporting.reported.isEmpty)
            }
        }
    }
}

extension Dish {
    fileprivate func with(name: String) -> Dish {
        Dish(
            id: id, mealId: mealId, name: name, quantity: quantity, positionInMeal: positionInMeal,
            version: version)
    }

    fileprivate func with(quantity value: Double) -> Dish {
        Dish(
            id: id, mealId: mealId, name: name,
            quantity: quantity.map { .init(value: value, unit: $0.unit, source: .corrected) },
            positionInMeal: positionInMeal, version: version)
    }
}

extension Ingredient {
    fileprivate func with(quantity: Double) -> Ingredient {
        Ingredient(
            id: id, dishId: dishId, name: name, quantity: quantity, quantitySource: .corrected,
            unit: unit, edibleGramsPerUnit: edibleGramsPerUnit, positionInDish: positionInDish,
            nutrientSource: nutrientSource, nutrients: nutrients, addedByUser: addedByUser)
    }
}
