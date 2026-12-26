import NuToriCore
import Testing

extension UsualDishCandidate {
    // 推定できた1つの食事の料理を、名前の順にいつもの料理として並べる
    static func named(_ names: [String]) throws -> [UsualDishCandidate] {
        let meal = try Meal.fixture(
            eatenAt: "2026-09-22T07:00:00+09:00", sentAt: "2026-09-22T07:01:00+09:00")
        let dishes = names.enumerated().map {
            Dish.fixture(mealId: meal.id, name: $0.element, positionInMeal: $0.offset)
        }
        let card = MealCard(
            meal: meal, status: .estimated, recordedOnThisDevice: false, dishes: dishes,
            ingredients: dishes.map { .fixture(dishId: $0.id, nutrients: [.energyKcal: 100]) },
            dishEstimationStatuses: [:], unsentDishIds: [])
        let candidates = candidates(of: UsualDishes(dishIds: dishes.map(\.id)), among: [card])
        try #require(candidates.count == names.count)
        return candidates
    }
}
