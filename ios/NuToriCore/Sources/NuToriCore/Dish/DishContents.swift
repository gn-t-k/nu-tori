import Foundation

public struct DishContents: Hashable, Sendable {
    public let dish: Dish
    public let ingredients: [Ingredient]
    public let totals: NutrientTotals
    public let progress: DishProgress
    public let failedAdditionName: String?

    public init(
        dish: Dish, ingredients: [Ingredient], progress: DishProgress, failedAdditionName: String?
    ) {
        self.dish = dish
        self.progress = progress
        self.failedAdditionName = failedAdditionName
        switch progress {
        case .settled, .notSent, .estimating, .deferredToNextDay, .awaitingSubscription:
            self.ingredients = ingredients
            totals = NutrientTotals(ingredients: ingredients)
        case .addingIngredient:
            self.ingredients = ingredients
            totals = NutrientTotals(ingredients: ingredients).markingIncomplete()
        case .noDishes, .failed:
            self.ingredients = ingredients.filter(\.addedByUser)
            totals = NutrientTotals(ingredients: self.ingredients).markingIncomplete()
        }
    }

    public init(
        dish: Dish, ingredientsInAnyOrder ingredients: [Ingredient], progress: DishProgress,
        failedAdditionName: String?
    ) {
        self.init(
            dish: dish,
            ingredients: ingredients.sortedInDishOrder(),
            progress: progress,
            failedAdditionName: failedAdditionName
        )
    }

    public var row: DishRow { DishRow(contents: self) }

    var isCopyable: Bool { progress == .settled && !ingredients.isEmpty }

    static func copyable(among cards: [MealCard]) -> [UUID: DishContents] {
        Dictionary(
            cards.filter { !$0.state.awaitsPhotoEstimation }
                .flatMap(\.contents.dishes)
                .filter(\.isCopyable)
                .map { ($0.dish.id, $0) },
            uniquingKeysWith: { first, _ in first })
    }

    var reestimatesOnRename: Bool {
        ingredients.isEmpty
            || ingredients.contains { ingredient in
                switch ingredient.nutrientSource {
                case .nutritionLabel, .entered: false
                case .foodComposition, .estimated, .shopPublished: !ingredient.addedByUser
                }
            }
    }

    var keepsQuantityOnRename: Bool {
        dish.quantity?.source == .corrected
            || ingredients.contains { ingredient in
                if case .shopPublished = ingredient.nutrientSource { true } else { false }
            }
    }

    var shownQuantity: Dish.Quantity? {
        progress.awaitsWholeDish && dish.quantity?.source == .estimated ? nil : dish.quantity
    }

    public var showsIngredientsAndNutrients: Bool {
        switch progress {
        case .settled: true
        case .addingIngredient, .noDishes, .failed: !ingredients.isEmpty
        case .notSent, .estimating, .deferredToNextDay, .awaitingSubscription: false
        }
    }

    var knownTotals: NutrientTotals? {
        switch progress {
        case .notSent, .estimating, .deferredToNextDay, .awaitingSubscription: nil
        case .addingIngredient: ingredients.isEmpty ? nil : totals
        case .noDishes, .failed, .settled: ingredients.isEmpty ? .knownZero : totals
        }
    }
}
