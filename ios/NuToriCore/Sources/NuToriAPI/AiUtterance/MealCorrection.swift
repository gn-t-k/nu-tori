public import Foundation

public enum MealCorrection: Hashable, Sendable {
    case dishQuantity(dishId: UUID, name: String, change: QuantityChange)
    case dishName(dishId: UUID, name: String, toName: String)
    case dishDeletion(dishId: UUID, name: String)
    case ingredientQuantity(ingredientId: UUID, name: String, change: QuantityChange)
    case ingredientDeletion(ingredientId: UUID, name: String)

    public struct QuantityChange: Hashable, Sendable {
        public let unit: String
        public let from: Double
        public let to: Double

        public init(unit: String, from: Double, to: Double) {
            self.unit = unit
            self.from = from
            self.to = to
        }
    }
}
