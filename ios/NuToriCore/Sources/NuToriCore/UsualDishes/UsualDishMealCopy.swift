import Foundation
import NuToriAPI

// いつもの料理の元の料理と材料を、新しい ID の食事に写す。計算はせず、元の今の値をそのまま写す（#1254 の「写して食事を作る」）。
// サーバーも同じ中身を自分の記録から写し、送ったあとは届いた値が同じ ID に当たる
struct UsualDishMealCopy: Sendable, Equatable {
    let meal: Meal
    let dishes: [Dish]
    let ingredients: [Ingredient]
    let dishCopies: [NewUsualDishMeal.DishCopy]

    // 材料の無い元は写さない。写せる料理の数が受け付ける範囲（1〜20 品）の外なら作らない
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
            sentAt: recordedAt, sentTimeZone: timeZone, entry: .usualDish, photoIds: [])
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
