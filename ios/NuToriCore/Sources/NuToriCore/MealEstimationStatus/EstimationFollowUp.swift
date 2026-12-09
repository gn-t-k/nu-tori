public struct EstimationFollowUp: Sendable {
    public init(
        sentAt: ContinuousClock.Instant,
        cache: any RecordCacheReading,
        now: @escaping @Sendable () -> ContinuousClock.Instant,
        wait: @escaping @Sendable (Duration) async throws -> Void
    ) {
        self.sentAt = sentAt
        self.cache = cache
        self.now = now
        self.wait = wait
    }

    public func run(sync: () async throws -> SyncResult?) async throws {
        let interval = Duration.seconds(3)
        let deadline = sentAt.advanced(by: .seconds(60))
        while try await hasEstimating(), now() < deadline {
            try await wait(interval)
            guard let result = try await sync(), result.ending == .finished else { return }
        }
    }

    private let sentAt: ContinuousClock.Instant
    private let cache: any RecordCacheReading
    private let now: @Sendable () -> ContinuousClock.Instant
    private let wait: @Sendable (Duration) async throws -> Void

    private func hasEstimating() async throws -> Bool {
        if try await cache.mealEstimationStatuses().values.contains(.estimating) {
            return true
        }
        return try await cache.dishEstimationStatuses().values.contains(.estimating)
    }
}
