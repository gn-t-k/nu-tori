public enum DishProgress: Hashable, Sendable {
    case settled
    case notSent
    case estimating
    case deferredToNextDay
    case awaitingSubscription
    case unestimable

    init(dish: Dish, status: DishEstimationStatus?, unsent: Bool, mealState: MealCardState) {
        if unsent {
            self = .notSent
            return
        }
        switch status {
        case nil:
            self =
                dish.quantity == nil || mealState.awaitsPhotoEstimation
                ? .notSent : .settled
        case .estimated: self = .settled
        case .estimating: self = .estimating
        case .deferredToNextDay: self = .deferredToNextDay
        case .awaitingSubscription: self = .awaitingSubscription
        case .noDishes, .failed: self = .unestimable
        }
    }

    public var isWaiting: Bool {
        switch self {
        case .notSent, .estimating, .deferredToNextDay, .awaitingSubscription: true
        case .settled, .unestimable: false
        }
    }
}
