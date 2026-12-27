public import Foundation

public struct ShownRecords: Sendable {
    public let meals: [UUID: Meal]
    public let dishes: [UUID: Dish]
    public let ingredients: [UUID: Ingredient]

    public static let none = ShownRecords(meals: [], dishes: [], ingredients: [])

    public init(meals: [Meal], dishes: [Dish], ingredients: [Ingredient]) {
        self.meals = Dictionary(meals.map { ($0.id, $0) }, uniquingKeysWith: { _, last in last })
        self.dishes = Dictionary(dishes.map { ($0.id, $0) }, uniquingKeysWith: { _, last in last })
        self.ingredients = Dictionary(
            ingredients.map { ($0.id, $0) }, uniquingKeysWith: { _, last in last })
    }

    func dishPlace(of dishId: UUID) -> (meal: Meal, place: RejectedMealLine.DishPlace)? {
        guard let dish = dishes[dishId], let meal = meals[dish.mealId] else { return nil }
        return (
            meal,
            RejectedMealLine.DishPlace(
                id: dish.id, name: dish.name, positionInMeal: dish.positionInMeal)
        )
    }

    func nextPosition(inDish dishId: UUID) -> Int {
        ingredients.values.nextPosition(inDish: dishId)
    }

    func ingredientPlace(of ingredientId: UUID)
        -> (meal: Meal, place: RejectedMealLine.IngredientPlace)?
    {
        ingredients[ingredientId].flatMap(place(of:))
    }

    func place(of ingredient: Ingredient) -> (meal: Meal, place: RejectedMealLine.IngredientPlace)?
    {
        guard let (meal, dish) = dishPlace(of: ingredient.dishId)
        else { return nil }
        return (
            meal,
            RejectedMealLine.IngredientPlace(
                id: ingredient.id, name: ingredient.name, unit: ingredient.unit,
                positionInDish: ingredient.positionInDish, dish: dish)
        )
    }
}
