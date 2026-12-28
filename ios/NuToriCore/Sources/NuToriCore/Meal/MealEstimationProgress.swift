public import Foundation

// 待っていた食事の結果が出た瞬間に触覚で知らせる（#325）
public struct MealEstimationProgress: Equatable, Sendable {
    public init(meals: [MealCard]) {
        waiting = ids(of: meals, where: \.isAwaitingEstimateNow)
        estimated = ids(of: meals) { $0 == .estimated }
        failed = ids(of: meals) {
            switch $0 {
            case .failed, .failedRetryable: true
            case .notSent, .awaitingPhotos, .estimating, .retrying, .estimated, .noDishes,
                .deferredToNextDay, .awaitingSubscription:
                false
            }
        }
        withoutDishes = ids(of: meals) { $0 == .noDishes }
    }

    public func hasEstimated(since earlier: MealEstimationProgress) -> Bool {
        !earlier.waiting.isDisjoint(with: estimated)
    }

    public func hasFailed(since earlier: MealEstimationProgress) -> Bool {
        !earlier.waiting.isDisjoint(with: failed)
    }

    public func hasFoundNoDishes(since earlier: MealEstimationProgress) -> Bool {
        !earlier.waiting.isDisjoint(with: withoutDishes)
    }

    private let waiting: Set<UUID>
    private let estimated: Set<UUID>
    private let failed: Set<UUID>
    private let withoutDishes: Set<UUID>
}

private func ids(of meals: [MealCard], where matches: (MealCardState) -> Bool) -> Set<UUID> {
    Set(meals.filter { matches($0.state) }.map(\.meal.id))
}
