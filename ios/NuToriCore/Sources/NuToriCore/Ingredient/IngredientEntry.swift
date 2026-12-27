public import Foundation

public struct IngredientEntry: Hashable, Sendable {
    public let dish: Dish
    public let name: String
    public let amount: IngredientAmount
    public let nutrients: [Nutrient: Double]
    public let replacedIngredientIds: [UUID]
}
