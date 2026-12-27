import Foundation
import NuToriCore
import Testing

@Suite("いつもの料理のシートに並べる候補")
struct UsualDishCandidateTests {
    @Suite("届いた並びの元に、出せない料理が混じっているとき")
    struct MixedSources {
        let candidates: [UsualDishCandidate]
        let shownDishIds: [UUID]

        init() throws {
            let estimatedMeal = try Meal.fixture(
                eatenAt: "2026-09-22T07:00:00+09:00", sentAt: "2026-09-22T07:01:00+09:00")
            let awaitingMeal = try Meal.fixture(
                eatenAt: "2026-09-22T12:00:00+09:00", sentAt: "2026-09-22T12:01:00+09:00")
            let protein = Dish.fixture(mealId: estimatedMeal.id, name: "プロテイン")
            let renamed = Dish.fixture(mealId: estimatedMeal.id, name: "バナナ", positionInMeal: 1)
            let reestimating = Dish.fixture(
                mealId: estimatedMeal.id, name: "味噌汁", positionInMeal: 2)
            let withoutIngredients = Dish.fixture(
                mealId: estimatedMeal.id, name: "水", positionInMeal: 3)
            let yogurt = Dish.fixture(mealId: estimatedMeal.id, name: "ヨーグルト", positionInMeal: 4)
            let inAwaitingMeal = Dish.fixture(mealId: awaitingMeal.id, name: "親子丼")
            let dishes = [
                protein, renamed, reestimating, withoutIngredients, yogurt, inAwaitingMeal,
            ]
            let ingredients = [protein, renamed, reestimating, yogurt, inAwaitingMeal].map {
                Ingredient.fixture(dishId: $0.id, nutrients: [.energyKcal: 100])
            }
            let cards = [
                MealCard(
                    meal: estimatedMeal, status: .estimated, recordedOnThisDevice: false,
                    dishes: dishes, ingredients: ingredients,
                    dishEstimationStatuses: [reestimating.id: .estimating],
                    unsentDishWrites: [renamed.id: .estimation]),
                MealCard(
                    meal: awaitingMeal, status: .estimating, recordedOnThisDevice: false,
                    dishes: dishes, ingredients: ingredients, dishEstimationStatuses: [:],
                    unsentDishWrites: [:]),
            ]
            candidates = UsualDishCandidate.candidates(
                of: UsualDishes(dishIds: [
                    UUID(), renamed.id, protein.id, reestimating.id, withoutIngredients.id,
                    inAwaitingMeal.id, yogurt.id,
                ]),
                among: cards)
            shownDishIds = [protein.id, yogurt.id]
        }

        @Test("キャッシュに無い・名前の直しを送れていない・推定し直しを待っている・材料が無い・推定を待つ食事の料理を除き、届いた順に並べること")
        func keepsOnlySettledDishesInOrder() {
            #expect(candidates.map(\.dish.id) == shownDishIds)
        }

        @Test("位置を、出せる候補の並びで 0 から振ること")
        func positionsAmongCandidates() {
            #expect(candidates.map(\.positionAmongCandidates) == [0, 1])
        }

        @Test("行に、料理の量と kcal を出すこと")
        func showsQuantityAndKilocalories() {
            #expect(candidates.first?.row.kilocalories == "100 kcal")
            #expect(candidates.first?.row.quantity == "1杯")
        }
    }

    @Suite("いつもの料理がまだ届いていないとき")
    struct NoUsualDishes {
        @Test("候補が無いこと")
        func isEmpty() throws {
            let card = try MealCard.fixture(status: .estimated, nutrients: [.energyKcal: 100])

            #expect(UsualDishCandidate.candidates(of: nil, among: [card]).isEmpty)
        }
    }
}
