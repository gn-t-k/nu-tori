public import Foundation

// フィードバックは推定が終わってから別に書かれる。出ない食事もあるので、30 秒でやめる（#1338）
public struct MealFeedbackFollowUp: Sendable {
    public init(
        estimatedAt: ContinuousClock.Instant,
        cache: any RecordCacheReading,
        date: @escaping @Sendable () -> Date,
        now: @escaping @Sendable () -> ContinuousClock.Instant,
        wait: @escaping @Sendable (Duration) async throws -> Void
    ) {
        self.estimatedAt = estimatedAt
        self.cache = cache
        self.date = date
        self.now = now
        self.wait = wait
    }

    public func run(sync: () async throws -> SyncResult?) async throws {
        let interval = Duration.seconds(3)
        let deadline = estimatedAt.advanced(by: .seconds(30))
        while now() < deadline, try await isAwaitingFeedback() {
            try await wait(interval)
            guard let result = try await sync(), result.ending == .finished else { return }
        }
    }

    private static let recentlySent: TimeInterval = 10 * 60

    private let estimatedAt: ContinuousClock.Instant
    private let cache: any RecordCacheReading
    private let date: @Sendable () -> Date
    private let now: @Sendable () -> ContinuousClock.Instant
    private let wait: @Sendable (Duration) async throws -> Void

    private func isAwaitingFeedback() async throws -> Bool {
        guard try await cache.accountSettings()?.showsMealFeedback != false else { return false }
        let sentAfter = date().addingTimeInterval(-Self.recentlySent)
        let recentMeals = try await cache.meals().filter { $0.sentAt >= sentAfter }
        guard !recentMeals.isEmpty else { return false }
        let statuses = try await cache.mealEstimationStatuses()
        let arrived = Set(try await cache.mealFeedbacks().map(\.mealId))
        return recentMeals.contains { meal in
            (statuses[meal.id] ?? meal.estimationStatusBeforeArrival) == .estimated
                && !arrived.contains(meal.id)
        }
    }
}
