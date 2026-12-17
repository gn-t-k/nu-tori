public import Foundation

public struct SyncedMealEstimationStatus: Sendable, Equatable {
    public let mealId: UUID
    public let status: Status

    public init(mealId: UUID, status: Status) {
        self.mealId = mealId
        self.status = status
    }

    public enum Status: String, Sendable, Equatable {
        case awaitingPhotos = "awaiting_photos"
        case estimating
        case estimated
        case noDishes = "no_dishes"
        case deferredToNextDay = "deferred_to_next_day"
        case awaitingSubscription = "awaiting_subscription"
        case failed
    }
}
