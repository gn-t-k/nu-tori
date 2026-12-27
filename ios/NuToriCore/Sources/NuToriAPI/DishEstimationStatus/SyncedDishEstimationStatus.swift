public import Foundation

public struct SyncedDishEstimationStatus: Sendable, Equatable {
    public let dishId: UUID
    public let status: Status
    public let ingredientAddition: IngredientAddition?

    public init(dishId: UUID, status: Status, ingredientAddition: IngredientAddition?) {
        self.dishId = dishId
        self.status = status
        self.ingredientAddition = ingredientAddition
    }

    public init(dishId: UUID, status: Status) {
        self.init(dishId: dishId, status: status, ingredientAddition: nil)
    }

    public enum Status: String, Sendable, Equatable {
        case estimating
        case deferredToNextDay = "deferred_to_next_day"
        case awaitingSubscription = "awaiting_subscription"
        case estimated
        case noDishes = "no_dishes"
        case failed
    }

    public struct IngredientAddition: Sendable, Equatable {
        public let name: String
        public let failed: Bool

        public init(name: String, failed: Bool) {
            self.name = name
            self.failed = failed
        }
    }
}
