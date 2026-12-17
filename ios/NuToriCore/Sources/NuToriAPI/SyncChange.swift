public import Foundation

public enum SyncChange: Sendable, Equatable {
    case weightRecord(SyncedWeightRecord)
    case weightRecordDeletion(recordId: UUID)
    case accountSettings(SyncedAccountSettings)
    case aiUtterance(SyncedAiUtterance)
    case dailyGuide(SyncedDailyGuide)
    case dish(SyncedDish)
    case dishDeletion(dishId: UUID)
    case dishEstimationStatus(SyncedDishEstimationStatus)
    case dishEstimationStatusDeletion(dishId: UUID)
    case expenditureEstimate(SyncedExpenditureEstimate)
    case goal(SyncedGoal)
    case ingredient(SyncedIngredient)
    case ingredientDeletion(ingredientId: UUID)
    case meal(SyncedMeal)
    case mealDeletion(mealId: UUID)
    case mealEstimationStatus(SyncedMealEstimationStatus)
    case mealEstimationStatusDeletion(mealId: UUID)
    case notice(SyncedNotice)
    case noticeRemoval(noticeId: UUID)
    case sentText(SyncedSentText)
    case sentTextRemoval(sentTextId: UUID)
    case sentTextStatus(SyncedSentTextStatus)
    case subscriptionStatus(SyncedSubscriptionStatus)
    case usualDishes(SyncedUsualDishes)
    case usualDishesAbsence
    case usualWeighingTime(SyncedUsualWeighingTime)
    case weightTrend(SyncedWeightTrend)
    case weightTrendAbsence
    case weeklyReview(SyncedWeeklyReview)
    case unknown(kind: String)
}
