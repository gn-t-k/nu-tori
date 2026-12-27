import Foundation
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncDevice {
    func mealCards(recordedOnThisDevice: Bool) -> [MealCard] {
        let cache = store.cache
        return TimelineRecords(
            meals: Array(cache.meals.values),
            mealEstimationStatuses: cache.mealEstimationStatusCache.all(),
            dishes: Array(cache.dishes.values),
            dishEstimationStatuses: cache.dishEstimationStatusCache.all(),
            ingredients: Array(cache.ingredients.values),
            sentTexts: [], sentTextStatuses: [], replies: []
        ).mealCards(
            recordedOnThisDevice: recordedOnThisDevice ? Set(cache.meals.keys) : [],
            unsentDishWrites: [:])
    }

    func selectingAll() throws -> UsualDishSelection {
        let candidates = UsualDishCandidate.candidates(
            of: store.cache.usualDishes, among: mealCards(recordedOnThisDevice: false))
        try #require(!candidates.isEmpty)
        return UsualDishSelection(candidates: candidates, filtered: false)
    }
}
