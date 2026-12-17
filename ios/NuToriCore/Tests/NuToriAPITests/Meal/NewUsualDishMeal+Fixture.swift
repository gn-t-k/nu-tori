import Foundation
import Testing

@testable import NuToriAPI

extension NewUsualDishMeal {
    static func fixture() throws -> NewUsualDishMeal {
        NewUsualDishMeal(
            id: try #require(UUID(uuidString: NuToriAPIClientTests.MealSync.mealId)),
            eatenAt: Date(timeIntervalSince1970: 1_767_225_600.123),
            eatenUtcOffsetSeconds: 32_400,
            sentAt: Date(timeIntervalSince1970: 1_767_225_600.123),
            sentTimeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
            dishes: [
                DishCopy(
                    dishId: try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000d1")),
                    sourceDishId: try #require(
                        UUID(uuidString: "00000000-0000-4000-8000-0000000000d2")),
                    ingredients: [
                        IngredientCopy(
                            ingredientId: try #require(
                                UUID(uuidString: "00000000-0000-4000-8000-0000000000e1")),
                            sourceIngredientId: try #require(
                                UUID(uuidString: "00000000-0000-4000-8000-0000000000e2")))
                    ])
            ]
        )
    }
}
