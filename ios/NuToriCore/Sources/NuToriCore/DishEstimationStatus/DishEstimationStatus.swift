public enum DishEstimationStatus: Hashable, Sendable {
    case estimating
    case deferredToNextDay
    case awaitingSubscription
    case estimated
    case noDishes
    case failed
}
