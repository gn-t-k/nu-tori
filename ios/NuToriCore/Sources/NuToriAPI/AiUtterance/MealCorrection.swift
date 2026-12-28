public import Foundation

public struct MealCorrection: Hashable, Sendable {
    public let mealId: UUID
    public let dishId: UUID
    public let name: String
    public let change: Change

    public init(mealId: UUID, dishId: UUID, name: String, change: Change) {
        self.mealId = mealId
        self.dishId = dishId
        self.name = name
        self.change = change
    }

    public enum Change: Hashable, Sendable {
        case dishQuantity(Quantity)
        case dishName(to: String)
        case dishDeletion
        case ingredientQuantity(IngredientPlace, Quantity)
        case ingredientDeletion(IngredientPlace)
    }

    public struct Quantity: Hashable, Sendable {
        public let unit: String
        public let from: Double
        public let to: Double

        public init(unit: String, from: Double, to: Double) {
            self.unit = unit
            self.from = from
            self.to = to
        }
    }

    public struct IngredientPlace: Hashable, Sendable {
        public let ingredientId: UUID
        public let dishName: String

        public init(ingredientId: UUID, dishName: String) {
            self.ingredientId = ingredientId
            self.dishName = dishName
        }
    }
}
