import Foundation
import NuToriAPI

struct UsualDishMealCopy: Sendable, Equatable {
    let meal: Meal
    let dishes: [Dish]
    let ingredients: [Ingredient]
    let dishCopies: [NewUsualDishMeal.DishCopy]

    init?(
        sources: [(dish: Dish, ingredients: [Ingredient])], recordedAt: Date, timeZone: TimeZone
    ) {
        let copied = sources.filter { !$0.ingredients.isEmpty }
        guard AcceptedRange.usualDishMealDishCount.bounds.contains(Double(copied.count)) else {
            return nil
        }
        let meal = Meal(
            id: UUID(), eatenAt: recordedAt,
            eatenUtcOffsetSeconds: timeZone.secondsFromGMT(for: recordedAt),
            sentAt: recordedAt, sentTimeZone: timeZone, entry: .usualDish, photoIds: [],
            caption: nil)
        var dishes: [Dish] = []
        var ingredients: [Ingredient] = []
        var dishCopies: [NewUsualDishMeal.DishCopy] = []
        for (position, source) in copied.enumerated() {
            let dish = Dish(
                id: UUID(), mealId: meal.id, name: source.dish.name,
                quantity: source.dish.quantity, positionInMeal: position, version: 1)
            let pairs = source.ingredients.sortedInDishOrder().map { ingredient in
                (
                    source: ingredient,
                    copy: Ingredient(
                        id: UUID(), dishId: dish.id, name: ingredient.name,
                        quantity: ingredient.quantity, quantitySource: ingredient.quantitySource,
                        unit: ingredient.unit, edibleGramsPerUnit: ingredient.edibleGramsPerUnit,
                        positionInDish: ingredient.positionInDish,
                        nutrientSource: ingredient.nutrientSource,
                        nutrients: ingredient.nutrients)
                )
            }
            dishes.append(dish)
            ingredients += pairs.map(\.copy)
            dishCopies.append(
                NewUsualDishMeal.DishCopy(
                    dishId: dish.id, sourceDishId: source.dish.id,
                    ingredients: pairs.map {
                        NewUsualDishMeal.IngredientCopy(
                            ingredientId: $0.copy.id, sourceIngredientId: $0.source.id)
                    }))
        }
        self.meal = meal
        self.dishes = dishes
        self.ingredients = ingredients
        self.dishCopies = dishCopies
    }
}
