import Foundation
import NuToriCore

extension MealCard {
    static func fixture(
        eatenAt: String = "2026-09-24T12:10:00+09:00",
        sentAt: String? = nil,
        status: MealEstimationStatus?,
        nutrients: [Nutrient: Double]? = nil,
        recordedOnThisDevice: Bool = true
    ) throws -> MealCard {
        let meal = try Meal.fixture(eatenAt: eatenAt, sentAt: sentAt ?? eatenAt)
        guard let nutrients else {
            return MealCard(
                meal: meal, status: status, recordedOnThisDevice: recordedOnThisDevice,
                dishes: [], ingredients: [], dishEstimationStatuses: [:], unsentDishWrites: [:])
        }
        let dish = Dish.fixture(mealId: meal.id)
        return MealCard(
            meal: meal, status: status, recordedOnThisDevice: recordedOnThisDevice,
            dishes: [dish],
            ingredients: [.fixture(dishId: dish.id, nutrients: nutrients)],
            dishEstimationStatuses: [:], unsentDishWrites: [:])
    }
}
