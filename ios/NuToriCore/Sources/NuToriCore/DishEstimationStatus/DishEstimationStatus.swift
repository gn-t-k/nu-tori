public struct DishEstimationStatus: Hashable, Sendable {
    public static let estimating = DishEstimationStatus(.estimating)
    public static let deferredToNextDay = DishEstimationStatus(.deferredToNextDay)
    public static let awaitingSubscription = DishEstimationStatus(.awaitingSubscription)
    public static let estimated = DishEstimationStatus(.estimated)
    public static let noDishes = DishEstimationStatus(.noDishes)
    public static let failed = DishEstimationStatus(.failed)

    public let stage: Stage
    public let ingredientAddition: IngredientAddition?

    public init(stage: Stage, ingredientAddition: IngredientAddition?) {
        self.stage = stage
        self.ingredientAddition = ingredientAddition
    }

    private init(_ stage: Stage) {
        self.init(stage: stage, ingredientAddition: nil)
    }

    public enum Stage: Hashable, Sendable {
        case estimating
        case deferredToNextDay
        case awaitingSubscription
        case estimated
        case noDishes
        case failed
    }

    public struct IngredientAddition: Hashable, Sendable {
        public let name: String
        public let failed: Bool

        public init(name: String, failed: Bool) {
            self.name = name
            self.failed = failed
        }
    }
}
