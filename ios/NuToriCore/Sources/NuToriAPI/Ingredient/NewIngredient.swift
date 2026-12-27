public import Foundation

public struct NewIngredient: Sendable, Equatable {
    public let id: UUID
    public let dishId: UUID
    public let name: String
    public let quantity: Double
    public let unit: String
    public let nutrients: [String: Double]
    public let positionInDish: Int
    public let replacedIngredientIds: [UUID]

    public init(
        id: UUID,
        dishId: UUID,
        name: String,
        quantity: Double,
        unit: String,
        nutrients: [String: Double],
        positionInDish: Int,
        replacedIngredientIds: [UUID]
    ) {
        self.id = id
        self.dishId = dishId
        self.name = name
        self.quantity = quantity
        self.unit = unit
        self.nutrients = nutrients
        self.positionInDish = positionInDish
        self.replacedIngredientIds = replacedIngredientIds
    }
}
