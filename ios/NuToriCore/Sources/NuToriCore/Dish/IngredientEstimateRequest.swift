public import Foundation

public struct IngredientEstimateRequest: Sendable, Equatable {
    public let dishId: UUID
    public let name: String
    public let amount: String?

    public init(dishId: UUID, name: String, amount: String?) {
        self.dishId = dishId
        self.name = name
        self.amount = amount
    }
}
