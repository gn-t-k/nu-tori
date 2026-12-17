import Foundation

public struct DishContents: Hashable, Sendable {
    public let dish: Dish
    public let ingredients: [Ingredient]
    public let totals: NutrientTotals
    public let progress: DishProgress

    public init(dish: Dish, ingredients: [Ingredient], progress: DishProgress) {
        self.dish = dish
        self.ingredients = ingredients
        self.progress = progress
        totals = NutrientTotals(ingredients: ingredients)
    }

    public init(
        dish: Dish, ingredientsInAnyOrder ingredients: [Ingredient], progress: DishProgress
    ) {
        self.init(
            dish: dish,
            ingredients: ingredients.sortedInDishOrder(),
            progress: progress
        )
    }

    public var row: DishRow { DishRow(contents: self) }

    var reestimatesOnRename: Bool {
        ingredients.isEmpty || !ingredients.allSatisfy { $0.nutrientSource.kind == .nutritionLabel }
    }

    var shownQuantity: Dish.Quantity? {
        progress.isWaiting && dish.quantity?.source == .estimated ? nil : dish.quantity
    }

    public var showsIngredientsAndNutrients: Bool { progress == .settled }

    var knownTotals: NutrientTotals? {
        switch progress {
        case .notSent, .estimating, .deferredToNextDay, .awaitingSubscription: nil
        case .unestimable: .knownZero
        case .settled: ingredients.isEmpty ? .knownZero : totals
        }
    }
}
