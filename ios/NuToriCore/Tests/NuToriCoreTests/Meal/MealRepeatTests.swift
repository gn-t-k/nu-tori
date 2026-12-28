import Foundation
import NuToriCore
import Testing

@Suite("過去の食事と同じものの写す元")
struct MealRepeatTests {
    let meal: Meal
    let rice: Dish
    let soup: Dish

    init() throws {
        meal = try Meal.fixture(
            eatenAt: "2026-09-22T07:00:00+09:00", sentAt: "2026-09-22T07:01:00+09:00")
        rice = Dish.fixture(mealId: meal.id, name: "ご飯", positionInMeal: 0)
        soup = Dish.fixture(mealId: meal.id, name: "味噌汁", positionInMeal: 1)
    }

    @Test("どの料理も写せる食事は、料理を食事の中の並びで持つこと")
    func keepsDishesInMealOrder() {
        let card = card(dishes: [soup, rice])

        #expect(MealRepeat(of: card)?.dishes.map(\.dish.id) == [rice.id, soup.id])
    }

    @Test("写真の推定を待っている食事は、料理が届いていても写せないこと")
    func refusesMealAwaitingEstimation() {
        let settled: [UUID: DishEstimationStatus] = [rice.id: .estimated, soup.id: .estimated]
        let card = card(
            status: .retrying, dishes: [rice, soup], dishEstimationStatuses: settled)

        #expect(card.contents.dishes.map(\.progress) == [.settled, .settled])
        #expect(MealRepeat(of: card) == nil)
    }

    @Test("推定し直しを待っている料理が混じる食事は、写せないこと")
    func refusesMealWithReestimatingDish() {
        let card = card(dishes: [rice, soup], dishEstimationStatuses: [soup.id: .estimating])

        #expect(MealRepeat(of: card) == nil)
    }

    @Test("推定できなかった料理が混じる食事は、使う人の足した材料があっても写せないこと")
    func refusesMealWithUnestimableDish() {
        let card = card(
            dishes: [rice, soup],
            ingredients: [
                .fixture(dishId: rice.id), .fixture(dishId: soup.id, addedByUser: true),
            ],
            dishEstimationStatuses: [soup.id: .failed])

        #expect(MealRepeat(of: card) == nil)
    }

    @Test("材料の無い料理が混じる食事は、写せないこと")
    func refusesMealWithDishWithoutIngredients() {
        let card = card(dishes: [rice, soup], ingredients: [.fixture(dishId: rice.id)])

        #expect(MealRepeat(of: card) == nil)
    }

    @Test("料理の無い食事は、写せないこと")
    func refusesMealWithoutDishes() {
        #expect(MealRepeat(of: card(status: .noDishes, dishes: [])) == nil)
    }

    @Test("20品までの食事は写せ、21品の食事は写せないこと")
    func refusesMoreDishesThanOneMealAccepts() {
        let dishes = (0..<21).map {
            Dish.fixture(mealId: meal.id, name: "料理\($0)", positionInMeal: $0)
        }

        #expect(MealRepeat(of: card(dishes: Array(dishes.prefix(20))))?.dishes.count == 20)
        #expect(MealRepeat(of: card(dishes: dishes)) == nil)
    }

    private func card(
        status: MealEstimationStatus = .estimated, dishes: [Dish],
        dishEstimationStatuses: [UUID: DishEstimationStatus] = [:]
    ) -> MealCard {
        card(
            status: status, dishes: dishes, ingredients: dishes.map { .fixture(dishId: $0.id) },
            dishEstimationStatuses: dishEstimationStatuses)
    }

    private func card(
        status: MealEstimationStatus = .estimated, dishes: [Dish], ingredients: [Ingredient],
        dishEstimationStatuses: [UUID: DishEstimationStatus] = [:]
    ) -> MealCard {
        MealCard(
            meal: meal, status: status, recordedOnThisDevice: false, dishes: dishes,
            ingredients: ingredients, dishEstimationStatuses: dishEstimationStatuses,
            unsentDishWrites: [:])
    }
}
