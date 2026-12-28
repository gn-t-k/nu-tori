public import Foundation

public struct MealRepeat: Hashable, Sendable {
    public let sourceDishIds: [UUID]

    public init?(of card: MealCard) {
        let dishes = card.contents.dishes
        guard !card.state.awaitsPhotoEstimation,
            AcceptedRange.usualDishMealDishCount.bounds.contains(Double(dishes.count)),
            dishes.allSatisfy(\.isCopyable)
        else { return nil }
        sourceDishIds = dishes.map(\.dish.id)
    }
}
