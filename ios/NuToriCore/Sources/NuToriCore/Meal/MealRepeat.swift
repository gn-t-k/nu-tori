public struct MealRepeat: Hashable, Sendable {
    public let dishes: [DishContents]

    public init?(of card: MealCard) {
        let dishes = card.contents.dishes
        guard !card.state.awaitsPhotoEstimation,
            AcceptedRange.usualDishMealDishCount.bounds.contains(Double(dishes.count)),
            dishes.allSatisfy(\.isCopyable)
        else { return nil }
        self.dishes = dishes
    }
}
