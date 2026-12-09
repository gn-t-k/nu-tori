public import Foundation

public struct SyncedDishEstimationStatus: Sendable, Equatable {
    public let dishId: UUID
    public let status: Status

    public init(dishId: UUID, status: Status) {
        self.dishId = dishId
        self.status = status
    }

    public enum Status: String, Sendable, Equatable {
        case estimating
        case deferredToNextDay = "deferred_to_next_day"
        case awaitingSubscription = "awaiting_subscription"
        case estimated
        case noDishes = "no_dishes"
        case failed
    }
}
