public enum MealEstimationStatus: Hashable, Sendable {
    case awaitingPhotos
    case estimating
    case estimated
    case noDishes
    case deferredToNextDay
    case awaitingSubscription
    case failed
}
