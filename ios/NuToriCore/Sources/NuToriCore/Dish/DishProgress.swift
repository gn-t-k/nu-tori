public enum DishProgress: Hashable, Sendable {
    case settled
    case notSent
    case estimating
    case deferredToNextDay
    case awaitingSubscription
    case noDishes
    case failed
    case addingIngredient(name: String, IngredientWait)

    public enum IngredientWait: Hashable, Sendable {
        case notSent
        case estimating
        case deferredToNextDay
        case awaitingSubscription

        // `DESIGN.md` の「文」: 同期を待っていることを文で注記しない
        var note: DishRow.Note? {
            switch self {
            case .notSent: nil
            case .estimating: .estimating
            case .deferredToNextDay: .deferredToNextDay
            case .awaitingSubscription: .awaitingSubscription
            }
        }
    }

    init(
        dish: Dish, status: DishEstimationStatus?, unsent: UnsentDishWrite?,
        mealState: MealCardState
    ) {
        switch unsent {
        case .estimation:
            self = .notSent
            return
        case .ingredientAddition(let name):
            self = .addingIngredient(name: name, .notSent)
            return
        case .ingredientEntry:
            self = .settled
            return
        case nil:
            break
        }
        let adding = status?.ingredientAddition.flatMap { $0.failed ? nil : $0.name }
        func waiting(_ wait: IngredientWait, otherwise progress: DishProgress) -> DishProgress {
            adding.map { .addingIngredient(name: $0, wait) } ?? progress
        }
        switch status?.stage {
        case nil:
            self =
                dish.quantity == nil || mealState.awaitsPhotoEstimation
                ? .notSent : .settled
        case .estimated: self = .settled
        case .estimating: self = waiting(.estimating, otherwise: .estimating)
        case .deferredToNextDay: self = waiting(.deferredToNextDay, otherwise: .deferredToNextDay)
        case .awaitingSubscription:
            self = waiting(.awaitingSubscription, otherwise: .awaitingSubscription)
        case .noDishes: self = .noDishes
        case .failed: self = .failed
        }
    }

    public var isWaiting: Bool {
        switch self {
        case .notSent, .estimating, .deferredToNextDay, .awaitingSubscription, .addingIngredient:
            true
        case .settled, .noDishes, .failed: false
        }
    }

    var awaitsWholeDish: Bool {
        switch self {
        case .notSent, .estimating, .deferredToNextDay, .awaitingSubscription: true
        case .settled, .noDishes, .failed, .addingIngredient: false
        }
    }
}
