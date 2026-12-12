public import Foundation

// 写す中身は送らず、元の ID と写しに振った ID の対だけを送る。サーバーが自分の記録から写す（#1254）
public struct NewUsualDishMeal: Sendable, Equatable {
    public let id: UUID
    public let eatenAt: Date
    public let eatenUtcOffsetSeconds: Int
    public let sentAt: Date
    public let sentTimeZone: TimeZone
    public let dishes: [DishCopy]

    public init(
        id: UUID,
        eatenAt: Date,
        eatenUtcOffsetSeconds: Int,
        sentAt: Date,
        sentTimeZone: TimeZone,
        dishes: [DishCopy]
    ) {
        self.id = id
        self.eatenAt = eatenAt
        self.eatenUtcOffsetSeconds = eatenUtcOffsetSeconds
        self.sentAt = sentAt
        self.sentTimeZone = sentTimeZone
        self.dishes = dishes
    }

    public struct DishCopy: Sendable, Equatable {
        public let dishId: UUID
        public let sourceDishId: UUID
        public let ingredients: [IngredientCopy]

        public init(dishId: UUID, sourceDishId: UUID, ingredients: [IngredientCopy]) {
            self.dishId = dishId
            self.sourceDishId = sourceDishId
            self.ingredients = ingredients
        }
    }

    public struct IngredientCopy: Sendable, Equatable {
        public let ingredientId: UUID
        public let sourceIngredientId: UUID

        public init(ingredientId: UUID, sourceIngredientId: UUID) {
            self.ingredientId = ingredientId
            self.sourceIngredientId = sourceIngredientId
        }
    }
}
