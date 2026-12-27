public import Foundation

public struct MealContents: Hashable, Sendable {
    public let dishes: [DishContents]
    public let totals: NutrientTotals
    public let nutrientSourceLine: NutrientSourceLine?
    public let showsNutrientCitation: Bool

    public var name: String? {
        dishes.isEmpty ? nil : dishes.map(\.dish.name).joined(separator: "・")
    }

    public var hasWaitingDishes: Bool { Self.hasWaiting(dishes) }

    public init(
        mealId: UUID,
        dishes: [Dish],
        ingredients: [Ingredient],
        dishEstimationStatuses: [UUID: DishEstimationStatus],
        unsentDishWrites: [UUID: UnsentDishWrite],
        mealState: MealCardState
    ) {
        let ingredientsByDish = Dictionary(grouping: ingredients, by: \.dishId)
        self.dishes =
            dishes
            .filter { $0.mealId == mealId }
            .sorted {
                ($0.positionInMeal, $0.id.uuidString) < ($1.positionInMeal, $1.id.uuidString)
            }
            .map { dish in
                let status = dishEstimationStatuses[dish.id]
                let unsent = unsentDishWrites[dish.id]
                let failedAddition = status?.ingredientAddition.flatMap {
                    $0.failed ? $0.name : nil
                }
                return DishContents(
                    dish: dish,
                    ingredientsInAnyOrder: ingredientsByDish[dish.id] ?? [],
                    progress: DishProgress(
                        dish: dish, status: status, unsent: unsent, mealState: mealState),
                    failedAdditionName: unsent == nil ? failedAddition : nil)
            }
        let combined = NutrientTotals(combining: self.dishes.compactMap(\.knownTotals))
        totals = Self.hasWaiting(self.dishes) ? combined.markingIncomplete() : combined
        let knownIngredients = self.dishes.filter { $0.knownTotals != nil }.flatMap(\.ingredients)
        nutrientSourceLine = NutrientSourceLine(ingredients: knownIngredients)
        showsNutrientCitation = knownIngredients.contains {
            $0.nutrientSource.kind == .foodComposition
        }
    }

    private static func hasWaiting(_ dishes: [DishContents]) -> Bool {
        dishes.contains { $0.progress.isWaiting }
    }
}
