import Foundation
import NuToriAPI
import NuToriCore
import Testing

// 毎朝プロテインを 30 g（量を直した）飲む人の、推定できた食事
struct UsualDishSource {
    let mealId = UUID()
    let dishId = UUID()
    let ingredientId = UUID()
    let records: [SyncChange]

    init() throws {
        records = [
            .meal(
                SyncedMeal(
                    id: mealId, eatenAt: try Date("2026-09-21T07:00:00+09:00", strategy: .iso8601),
                    eatenUtcOffsetSeconds: 32_400,
                    sentAt: try Date("2026-09-21T07:01:00+09:00", strategy: .iso8601),
                    sentTimeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
                    entryMethod: .captured(sentTextId: nil), photoIds: [UUID()])),
            .mealEstimationStatus(.init(mealId: mealId, status: .estimated)),
            .dish(
                SyncedDish(
                    id: dishId, mealId: mealId, name: "プロテイン",
                    quantity: .init(value: 30, unit: "g", source: .corrected),
                    positionInMeal: 0, version: 2)),
            .ingredient(
                SyncedIngredient(
                    id: ingredientId, dishId: dishId, name: "ホエイプロテイン", quantity: 30,
                    quantitySource: .corrected, unit: "g", edibleGramsPerUnit: 1,
                    positionInDish: 0, nutrientSource: .entered(basisGrams: 30),
                    nutrients: ["energy_kcal": 400], addedByUser: true)),
            .usualDishes(SyncedUsualDishes(dishIds: [dishId])),
        ]
    }
}
