import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncTests {
    @Suite("料理の栄養と材料を直したとき")
    struct IngredientEdits {
        static let mealId = UUID(uuidString: "00000000-0000-4000-8000-0000000000f1")!
        static let dishId = UUID(uuidString: "00000000-0000-4000-8000-0000000000d1")!
        static let riceId = UUID(uuidString: "00000000-0000-4000-8000-0000000000e1")!
        static let chickenId = UUID(uuidString: "00000000-0000-4000-8000-0000000000e2")!
        static let eggId = UUID(uuidString: "00000000-0000-4000-8000-0000000000e3")!

        static func ingredient(
            _ id: UUID, _ name: String, kilocalories: Double, position: Int,
            addedByUser: Bool = false
        ) -> SyncedIngredient {
            SyncedIngredient(
                id: id, dishId: dishId, name: name, quantity: 100, quantitySource: .estimated,
                unit: "g", edibleGramsPerUnit: 1, positionInDish: position,
                nutrientSource: .estimated, nutrients: ["energy_kcal": kilocalories],
                addedByUser: addedByUser)
        }

        static func records() throws -> [SyncChange] {
            let eatenAt = try Date("2026-09-21T12:00:00+09:00", strategy: .iso8601)
            return [
                .meal(
                    SyncedMeal(
                        id: mealId, eatenAt: eatenAt, eatenUtcOffsetSeconds: 32_400,
                        sentAt: eatenAt,
                        sentTimeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
                        entryMethod: .captured(sentTextId: nil), photoIds: [UUID()])),
                .mealEstimationStatus(.init(mealId: mealId, status: .estimated)),
                .dish(
                    SyncedDish(
                        id: dishId, mealId: mealId, name: "親子丼",
                        quantity: .init(value: 1, unit: "杯", source: .estimated),
                        positionInMeal: 0, version: 1)),
                .ingredient(ingredient(riceId, "ご飯", kilocalories: 300, position: 0)),
                .ingredient(ingredient(chickenId, "鶏もも肉", kilocalories: 200, position: 1)),
            ]
        }

        static func device(
            connection: FakeSyncServer.Connection = .online,
            estimateIngredient:
                @escaping @Sendable (UUID, String, String?) -> FakeSyncServer.IngredientEstimate =
                { _, _, _ in .fails }
        ) async throws -> RecordSyncDevice {
            let clock = SteppingClock()
            let device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(
                        records: try records(), startedOn: RecordSyncDevice.startedOn,
                        connection: connection, estimateIngredient: estimateIngredient),
                    clock: clock),
                goals: [try .maintaining()])
            if case .offline = connection {
                try await device.store.apply(SyncBoxResult(changes: try records()))
            } else {
                _ = try await device.recordSync.sync()
            }
            return device
        }

        static func contents(_ device: RecordSyncDevice) async throws -> DishContents {
            let cache = device.store.cache
            let unsent = UnsentDishWrite.byDishId(in: try await device.store.pendingEntries())
            let card = try #require(
                TimelineRecords(
                    meals: Array(cache.meals.values),
                    mealEstimationStatuses: cache.mealEstimationStatusCache.all(),
                    dishes: Array(cache.dishes.values),
                    dishEstimationStatuses: cache.dishEstimationStatusCache.all(),
                    ingredients: Array(cache.ingredients.values),
                    sentTexts: [], sentTextStatuses: [], replies: []
                ).mealCards(recordedOnThisDevice: [], unsentDishWrites: unsent).first)
            return try #require(card.contents.dishes.first)
        }

        static func rejectedLine(_ device: RecordSyncDevice) throws -> RejectedMealLine {
            var lines = RejectedLines()
            lines.add(device.reflection.rejectedWrites)
            return try #require(lines.lines.compactMap(\.mealLine).first)
        }

        static func entering(_ kilocalories: String, in contents: DishContents) throws -> UserEdit {
            .enterIngredient(
                try #require(
                    DishNutritionDraft(contents: contents, typed: [.energyKcal: kilocalories])
                        .entry))
        }

        static func addingEgg(entersNutrients: Bool, to contents: DishContents) throws -> UserEdit {
            var draft = IngredientAdditionDraft()
            draft.name = "ゆで卵"
            draft.amount = "1個"
            draft.entersNutrients = entersNutrients
            draft.typedNutrients = [.energyKcal: "76"]
            return try #require(draft.edit(for: contents.dish))
        }

        @Suite("栄養を数字で入れたとき")
        struct NutritionEntered {
            @Test("送る前から、材料が料理と同じ名前と量の1つになり、合計が入れた数字になること")
            func replacesBeforeSending() async throws {
                let device = try await device(connection: .offline)

                let outcome = try await device.recordSync.perform(
                    entering("720", in: try await contents(device)), in: .gmt)

                let contents = try await contents(device)
                let ingredient = try #require(contents.ingredients.first)
                #expect(outcome == .written(recordCount: 1))
                #expect(contents.ingredients.count == 1)
                #expect(ingredient.name == "親子丼")
                #expect([ingredient.quantity, ingredient.edibleGramsPerUnit] == [1, 1])
                #expect(ingredient.unit == "杯")
                #expect(ingredient.nutrientSource == .entered(basisGrams: 1))
                #expect(ingredient.addedByUser)
                #expect(contents.totals[.energyKcal] == .exactly(720))
                #expect(contents.progress == .settled)
            }

            @Test("送ったあとも、同じ ID の材料と合計のままで、送り待ちが無くなること")
            func keepsAfterSync() async throws {
                let device = try await device()
                _ = try await device.recordSync.perform(
                    entering("720", in: try await contents(device)), in: .gmt)
                let enteredId = try #require(try await contents(device).ingredients.first).id
                await device.reflection.finishedSyncs.reaches(2)

                let contents = try await contents(device)
                #expect(contents.ingredients.map(\.id) == [enteredId])
                #expect(contents.totals[.energyKcal] == .exactly(720))
                #expect(contents.dish.version == 2)
                #expect(try await device.store.pendingEntries().isEmpty)
                #expect(device.reflection.rejectedWrites.isEmpty)
            }
        }

        @Suite("ほかの端末が材料を消したあと、古いキャッシュのまま栄養を数字で入れたとき")
        struct NutritionEnteredOverStaleIngredients {
            let device: RecordSyncDevice

            init() async throws {
                let clock = SteppingClock()
                let server = FakeSyncServerProbe.passing(
                    .init(
                        records: try IngredientEdits.records(),
                        startedOn: RecordSyncDevice.startedOn), clock: clock)
                device = try RecordSyncDevice(
                    clock: clock, server: server, goals: [try .maintaining()])
                let otherDevice = try RecordSyncDevice(
                    clock: clock, server: server, goals: [try .maintaining()])
                _ = try await device.recordSync.sync()
                _ = try await otherDevice.recordSync.sync()
                let chicken = try #require(otherDevice.store.cache.ingredients[chickenId])
                _ = try await otherDevice.recordSync.perform(.deleteIngredient(chicken), in: .gmt)
                await otherDevice.reflection.finishedSyncs.reaches(2)
                _ = try await device.recordSync.perform(
                    entering("720", in: try await contents(device)), in: .gmt)
                await device.reflection.finishedSyncs.reaches(2)
            }

            @Test("入れた材料を外し、サーバーの今の材料に戻すこと")
            func restoresCurrentIngredients() async throws {
                let contents = try await contents(device)

                #expect(contents.ingredients.map(\.id) == [riceId])
                #expect(contents.totals[.energyKcal] == .exactly(300))
            }

            @Test("「栄養を直せませんでした。」を料理の下に出すこと")
            func showsLine() async throws {
                let line = try rejectedLine(device)

                #expect(device.reflection.rejectedWrites.map(\.reason) == [.ingredientsReplaced])
                #expect(line.text == "栄養を直せませんでした。")
                #expect(line.subject == .enteredNutrition(try dishPlace()))
            }

            private func dishPlace() throws -> RejectedMealLine.DishPlace {
                RejectedMealLine.DishPlace(id: dishId, name: "親子丼", positionInMeal: 0)
            }
        }

        @Suite("数字を入れて材料を足したとき")
        struct IngredientEntered {
            @Test("推定を待たずに最後に足し、合計に加えること")
            func addsLast() async throws {
                let device = try await device(connection: .offline)

                _ = try await device.recordSync.perform(
                    addingEgg(entersNutrients: true, to: try await contents(device)), in: .gmt)

                let contents = try await contents(device)
                #expect(contents.ingredients.map(\.name) == ["ご飯", "鶏もも肉", "ゆで卵"])
                #expect(contents.ingredients.map(\.positionInDish) == [0, 1, 2])
                #expect(contents.totals[.energyKcal] == .exactly(576))
                #expect(contents.progress == .settled)
            }
        }

        @Suite("推定で材料を足したとき")
        struct IngredientEstimated {
            static let egg: @Sendable (UUID, String, String?) -> FakeSyncServer.IngredientEstimate =
                { _, name, amount in
                    guard amount == "1個" else { return .fails }
                    return .adds(
                        IngredientEdits.ingredient(
                            eggId, name, kilocalories: 76, position: 2, addedByUser: true))
                }

            @Test("送る前は、足す材料の名前を持ったまま、ほかの材料と「以上」の合計を見せること")
            func showsOtherIngredientsBeforeSending() async throws {
                let device = try await device(connection: .offline)

                _ = try await device.recordSync.perform(
                    addingEgg(entersNutrients: false, to: try await contents(device)), in: .gmt)

                let contents = try await contents(device)
                #expect(contents.progress == .addingIngredient(name: "ゆで卵", .notSent))
                #expect(contents.ingredients.map(\.name) == ["ご飯", "鶏もも肉"])
                #expect(contents.totals[.energyKcal] == .atLeast(500))
            }

            @Test("送ると推定中になり、次の取得で材料が1つ増えて合計が増えること")
            func addsAfterEstimation() async throws {
                let device = try await device(estimateIngredient: Self.egg)
                _ = try await device.recordSync.perform(
                    addingEgg(entersNutrients: false, to: try await contents(device)), in: .gmt)
                await device.reflection.finishedSyncs.reaches(2)
                let waiting = try await contents(device)

                await device.advance(by: .seconds(3), untilFinishedSyncs: 3)

                let added = try await contents(device)
                #expect(waiting.progress == .addingIngredient(name: "ゆで卵", .estimating))
                #expect(added.progress == .settled)
                #expect(added.ingredients.map(\.name) == ["ご飯", "鶏もも肉", "ゆで卵"])
                #expect(added.totals[.energyKcal] == .exactly(576))
            }

            @Test("推定できなかったら、もとの材料と合計のまま、足せなかった名前を持つこと")
            func keepsWhenFailed() async throws {
                let device = try await device()
                _ = try await device.recordSync.perform(
                    addingEgg(entersNutrients: false, to: try await contents(device)), in: .gmt)
                await device.reflection.finishedSyncs.reaches(2)

                await device.advance(by: .seconds(3), untilFinishedSyncs: 3)

                let contents = try await contents(device)
                #expect(contents.failedAdditionName == "ゆで卵")
                #expect(contents.progress == .settled)
                #expect(contents.ingredients.map(\.name) == ["ご飯", "鶏もも肉"])
                #expect(contents.totals[.energyKcal] == .exactly(500))
            }
        }

        @Suite("材料を消したとき")
        struct IngredientDeleted {
            @Test("送る前から、材料が消えて合計が減ること")
            func removesBeforeSending() async throws {
                let device = try await device(connection: .offline)
                let chicken = try #require(device.store.cache.ingredients[chickenId])

                _ = try await device.recordSync.perform(.deleteIngredient(chicken), in: .gmt)

                let contents = try await contents(device)
                #expect(contents.ingredients.map(\.id) == [riceId])
                #expect(contents.totals[.energyKcal] == .exactly(300))
            }

            @Test("ほかの端末がもう1つを消していて最後の材料になっていたら、材料を戻して、最後なので消せないと出すこと")
            func restoresLastIngredient() async throws {
                let device = try await device()
                let rice = try #require(device.store.cache.ingredients[riceId])
                let chicken = try #require(device.store.cache.ingredients[chickenId])
                _ = try await device.recordSync.perform(.deleteIngredient(chicken), in: .gmt)
                await device.reflection.finishedSyncs.reaches(2)

                _ = try await device.recordSync.perform(.deleteIngredient(rice), in: .gmt)
                await device.reflection.finishedSyncs.reaches(3)

                let line = try rejectedLine(device)
                #expect(try await contents(device).ingredients.map(\.id) == [riceId])
                #expect(line.text == "「ご飯」は最後の材料なので、削除できませんでした。")
            }
        }
    }
}
