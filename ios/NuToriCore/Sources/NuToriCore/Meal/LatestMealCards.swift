public import Foundation

@MainActor
public final class LatestMealCards {
    public nonisolated init() {}

    public func cards(
        of records: TimelineCacheRecords, recordedOnThisDevice: Set<UUID>,
        unsentDishWrites: [UUID: UnsentDishWrite]
    ) -> [MealCard] {
        let source = Source(
            meals: records.meals, mealEstimationStatuses: records.mealEstimationStatuses,
            dishes: records.dishes, dishEstimationStatuses: records.dishEstimationStatuses,
            ingredients: records.ingredients, recordedOnThisDevice: recordedOnThisDevice,
            unsentDishWrites: unsentDishWrites)
        if let latest, latest.source == source {
            self.latest = (source, latest.cards)
            return latest.cards
        }
        let cards = records.timelineRecords.mealCards(
            recordedOnThisDevice: recordedOnThisDevice, unsentDishWrites: unsentDishWrites)
        latest = (source, cards)
        return cards
    }

    private struct Source: Equatable {
        let meals: [Meal]
        let mealEstimationStatuses: [MealEstimationStatusSyncing.Status]
        let dishes: [Dish]
        let dishEstimationStatuses: [DishEstimationStatusSyncing.Status]
        let ingredients: [Ingredient]
        let recordedOnThisDevice: Set<UUID>
        let unsentDishWrites: [UUID: UnsentDishWrite]
    }

    private var latest: (source: Source, cards: [MealCard])?
}
