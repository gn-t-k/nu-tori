import Foundation
import NuToriAPI
import NuToriCore
import Testing

struct TwoDishMealSource {
    let mealId = UUID()
    let dishIds = [UUID(), UUID()]
    let records: [SyncChange]

    init() throws {
        let dishes = [
            (id: dishIds[0], name: "ご飯", unit: "杯", kilocalories: 234.0),
            (id: dishIds[1], name: "味噌汁", unit: "椀", kilocalories: 56.0),
        ]
        let mealId = mealId
        records =
            [
                .meal(
                    SyncedMeal(
                        id: mealId,
                        eatenAt: try Date("2026-09-21T07:00:00+09:00", strategy: .iso8601),
                        eatenUtcOffsetSeconds: 32_400,
                        sentAt: try Date("2026-09-21T07:01:00+09:00", strategy: .iso8601),
                        sentTimeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
                        entryMethod: .captured(sentTextId: nil), photoIds: [UUID()])),
                .mealEstimationStatus(.init(mealId: mealId, status: .estimated)),
                .usualDishes(SyncedUsualDishes(dishIds: [])),
            ]
            + dishes.enumerated().flatMap { position, dish -> [SyncChange] in
                [
                    .dish(
                        SyncedDish(
                            id: dish.id, mealId: mealId, name: dish.name,
                            quantity: .init(value: 1, unit: dish.unit, source: .estimated),
                            positionInMeal: position, version: 1)),
                    .ingredient(
                        SyncedIngredient(
                            id: UUID(), dishId: dish.id, name: dish.name, quantity: 100,
                            quantitySource: .estimated, unit: "g", edibleGramsPerUnit: 1,
                            positionInDish: 0, nutrientSource: .estimated,
                            nutrients: ["energy_kcal": dish.kilocalories])),
                ]
            }
    }
}
