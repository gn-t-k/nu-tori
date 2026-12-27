import Foundation
import NuToriCore
import Testing

extension MealEditOfferTests {
    @Suite("料理の画面の、栄養を数字で入れる・材料を足す・材料を消す")
    struct IngredientEdits {
        static func screen(
            status: DishEstimationStatus? = .estimated, ingredientCount: Int = 2,
            addedByUser: Bool = false, unsent: UnsentDishWrite? = nil
        ) throws -> MealEditOffer.DishScreenOffer {
            let dishId = UUID()
            let offer = try MealEditOfferTests.offer(
                status: .estimated,
                dishes: { [.fixture(id: dishId, mealId: $0)] },
                dishEstimationStatuses: { _ in status.map { [dishId: $0] } ?? [:] },
                unsentDishWrites: { _ in unsent.map { [dishId: $0] } ?? [:] },
                ingredients: { _ in
                    (0..<ingredientCount).map {
                        .fixture(
                            dishId: dishId, positionInDish: $0, nutrients: [.energyKcal: 100],
                            addedByUser: addedByUser)
                    }
                })
            return try #require(offer.dishScreen(dishId: dishId, rejectedLines: []))
        }

        static func adding(_ stage: DishEstimationStatus.Stage) -> DishEstimationStatus {
            DishEstimationStatus(
                stage: stage, ingredientAddition: .init(name: "ゆで卵", failed: false))
        }

        @Test("推定できた料理で3つとも出し、材料が1つだけなら消す操作だけを出さないこと")
        func offersEdits() throws {
            let several = try Self.screen()
            let single = try Self.screen(ingredientCount: 1)

            #expect(several.offersIngredientEdits)
            #expect(several.deletesIngredients)
            #expect(single.offersIngredientEdits)
            #expect(!single.deletesIngredients)
        }

        @Test("足す材料の推定を待つあいだは、ほかの材料を見せたまま、3つとほかの直しを出さないこと")
        func hidesEditsWhileAdding() throws {
            let screen = try Self.screen(status: Self.adding(.estimating))

            #expect(screen.ingredients?.count == 2)
            #expect(!screen.offersIngredientEdits)
            #expect(!screen.deletesIngredients)
            #expect(!screen.editsNameAndQuantity)
            #expect(screen.footerNote(editingName: false) == "推定が終わると直せます。")
        }

        @Test("待ちの文を、料理の名前の下ではなく、足す材料の行に出すこと")
        func placesNoteOnIngredientRow() throws {
            let screen = try Self.screen(status: Self.adding(.estimating))

            #expect(screen.progressNote == nil)
            #expect(screen.addingIngredient?.name == "ゆで卵")
            #expect(screen.addingIngredient?.note?.text == "推定しています…")
        }

        @Test("まだ送れていないあいだは、足す材料の名前だけを出すこと")
        func showsUnsentNameOnly() throws {
            let screen = try Self.screen(unsent: .ingredientAddition(name: "ゆで卵"))

            #expect(screen.addingIngredient?.name == "ゆで卵")
            #expect(screen.addingIngredient?.note == nil)
        }

        @Test("足す材料を推定できなかったら、名前を入れた文を出し、3つを出すこと")
        func explainsFailedAddition() throws {
            let screen = try Self.screen(
                status: DishEstimationStatus(
                    stage: .estimated, ingredientAddition: .init(name: "ゆで卵", failed: true)))

            #expect(screen.failedAdditionText == "「ゆで卵」を推定できませんでした。")
            #expect(screen.offersIngredientEdits)
        }

        @Test("推定できず材料も無い料理では、材料と栄養を出さずに、足す操作と数字を入れる操作を出すこと")
        func offersEditsOnUnestimableDish() throws {
            let screen = try Self.screen(status: .failed, ingredientCount: 0)

            #expect(screen.ingredients == nil)
            #expect(screen.offersIngredientEdits)
        }

        @Test("推定か写しで作った材料が、栄養成分表示か入れた値のものだけなら、名前を直すときに推定し直す注記を出さないこと")
        func omitsReestimationNote() throws {
            let added = try Self.screen(addedByUser: true)
            let estimated = try Self.screen()

            #expect(added.footerNote(editingName: true) == nil)
            #expect(estimated.footerNote(editingName: true) == "名前を変えると、量と材料を推定し直します。")
        }
    }
}
