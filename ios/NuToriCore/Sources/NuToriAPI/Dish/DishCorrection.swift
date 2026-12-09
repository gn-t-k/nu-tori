public import Foundation

public struct DishCorrection: Sendable, Equatable {
    public let id: UUID
    public let name: String
    public let quantity: Quantity?

    public init(id: UUID, name: String, quantity: Quantity?) {
        self.id = id
        self.name = name
        self.quantity = quantity
    }

    public struct Quantity: Sendable, Equatable {
        public let value: Double
        public let proportionedIngredients: [ProportionedIngredient]

        public init(value: Double, proportionedIngredients: [ProportionedIngredient]) {
            self.value = value
            self.proportionedIngredients = proportionedIngredients
        }
    }

    public struct ProportionedIngredient: Sendable, Equatable {
        public let ingredientId: UUID
        public let quantity: Double

        public init(ingredientId: UUID, quantity: Double) {
            self.ingredientId = ingredientId
            self.quantity = quantity
        }
    }
}
