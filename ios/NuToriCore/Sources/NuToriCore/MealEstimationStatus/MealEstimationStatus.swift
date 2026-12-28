public import Foundation

public enum MealEstimationStatus: Hashable, Sendable {
    case awaitingPhotos
    case estimating
    case retrying
    case estimated
    case noDishes
    case deferredToNextDay
    case awaitingSubscription
    case failed
    case failedRetryable(notBefore: Date?)
}
