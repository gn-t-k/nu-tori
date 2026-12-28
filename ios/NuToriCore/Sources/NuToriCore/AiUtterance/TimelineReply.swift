public import Foundation

public struct TimelineReply: Hashable, Sendable {
    public let id: UUID
    public let sentTextId: UUID
    public let body: String
    public let isGrowing: Bool
    public let referencedMeals: [MealCard]
    public let mealCorrections: ReplyMealCorrections?

    public init(
        id: UUID, sentTextId: UUID, body: String, isGrowing: Bool,
        referencedMeals: [MealCard], mealCorrections: ReplyMealCorrections?
    ) {
        self.id = id
        self.sentTextId = sentTextId
        self.body = body
        self.isGrowing = isGrowing
        self.referencedMeals = referencedMeals
        self.mealCorrections = mealCorrections
    }
}
