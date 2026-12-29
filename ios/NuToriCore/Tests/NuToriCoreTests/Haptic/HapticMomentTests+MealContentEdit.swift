import Foundation
import NuToriCore
import Testing

extension HapticMomentTests {
    @Suite("食事の中身を作る・直す編集を書いた結果のとき")
    struct MealContentEdit {
        let dish = Dish.fixture()
        let written = UserEdit.Outcome.written(recordCount: 1)

        @Test("いつもの料理から食事を記録して書けたら、記録が書けたときになること")
        func usualDishMealRecorded() throws {
            let selection = UsualDishSelection(
                candidates: try UsualDishCandidate.named(["バナナ"]), filtered: false)

            #expect(
                HapticMoment(
                    .recordUsualDishMeal(selection, recordedAt: .distantPast), outcome: written)
                    == .recordWritten)
        }

        @Test("材料を栄養と一緒に自分で入れて書けたら、記録が書けたときになること")
        func ingredientEntered() throws {
            var draft = IngredientAdditionDraft()
            draft.name = "ゆで卵"
            draft.entersNutrients = true
            draft.typedNutrients = [.energyKcal: "67"]
            let edit = try #require(draft.edit(for: dish))
            guard case .enterIngredient = edit else {
                Issue.record("材料を自分で入れる編集になっていない: \(edit)")
                return
            }

            #expect(HapticMoment(edit, outcome: written) == .recordWritten)
        }

        @Test("材料を足す推定を送って書けたら、記録が書けたときになること")
        func ingredientEstimated() {
            let request = IngredientEstimateRequest(dishId: dish.id, name: "ゆで卵", amount: nil)

            #expect(HapticMoment(.estimateIngredient(request), outcome: written) == .recordWritten)
        }

        @Test("材料を消して書けたら、記録が書けたときになること")
        func ingredientDeleted() {
            #expect(
                HapticMoment(.deleteIngredient(.fixture(dishId: dish.id)), outcome: written)
                    == .recordWritten)
        }
    }
}
