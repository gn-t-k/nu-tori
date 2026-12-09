public import Foundation

public struct NewDish: Sendable, Equatable {
    public let id: UUID
    public let mealId: UUID
    public let name: String
    public let positionInMeal: Int

    public init(id: UUID, mealId: UUID, name: String, positionInMeal: Int) {
        self.id = id
        self.mealId = mealId
        self.name = name
        self.positionInMeal = positionInMeal
    }
}
