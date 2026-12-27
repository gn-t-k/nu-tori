import Foundation

struct HealthDishChanges {
    let writtenDishIdsToDelete: [UUID]
    let dishesToWrite: [DishToWrite]

    init(store: any RecordCacheReading & HealthDishWriteStoring) async throws {
        let dishes = try await store.dishes()
        let written = try await store.dishVersionsWrittenToHealth()
        let statuses = try await store.dishEstimationStatuses()
        let ingredients = try await store.ingredients()
        let meals = try await store.meals()
        let mealsById = Dictionary(
            meals.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        let dishesById = Dictionary(
            dishes.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        let ingredientsByDish = Dictionary(grouping: ingredients, by: \.dishId)

        writtenDishIdsToDelete = written.keys
            .filter { dishId in
                guard let dish = dishesById[dishId] else { return true }
                return mealsById[dish.mealId] == nil || ingredientsByDish[dishId] == nil
            }
            .sorted { $0.uuidString < $1.uuidString }
        dishesToWrite =
            dishes
            .compactMap { dish -> (dish: Dish, meal: Meal)? in
                guard let meal = mealsById[dish.mealId],
                    dish.quantity != nil || Self.endedEstimation(statuses[dish.id]),
                    ingredientsByDish[dish.id] != nil,
                    !Self.awaitsEstimation(statuses[dish.id]),
                    dish.version > (written[dish.id] ?? 0)
                else {
                    return nil
                }
                return (dish, meal)
            }
            .sorted {
                ($0.meal.eatenAt, $0.dish.positionInMeal, $0.dish.id.uuidString)
                    < ($1.meal.eatenAt, $1.dish.positionInMeal, $1.dish.id.uuidString)
            }
            .map {
                DishToWrite(
                    contents: DishContents(
                        dish: $0.dish, ingredientsInAnyOrder: ingredientsByDish[$0.dish.id] ?? [],
                        progress: .settled, failedAdditionName: nil),
                    meal: $0.meal)
            }
    }

    private static func endedEstimation(_ status: DishEstimationStatus?) -> Bool {
        status != nil && !awaitsEstimation(status)
    }

    private static func awaitsEstimation(_ status: DishEstimationStatus?) -> Bool {
        switch status?.stage {
        case .estimating, .deferredToNextDay, .awaitingSubscription: true
        case .estimated, .noDishes, .failed, nil: false
        }
    }

    struct DishToWrite {
        let contents: DishContents
        let meal: Meal
    }
}
