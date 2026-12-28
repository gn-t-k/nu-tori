public import Foundation

public struct SyncedMealEstimationStatus: Sendable, Equatable {
    public let mealId: UUID
    public let status: Status

    public init(mealId: UUID, status: Status) {
        self.mealId = mealId
        self.status = status
    }

    public enum Status: Sendable, Equatable {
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
}
