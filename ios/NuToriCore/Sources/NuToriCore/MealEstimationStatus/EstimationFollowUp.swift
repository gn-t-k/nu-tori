public struct EstimationFollowUp: Sendable {
    public static func whileOpen(
        startedAt: ContinuousClock.Instant,
        cache: any RecordCacheReading,
        now: @escaping @Sendable () -> ContinuousClock.Instant,
        wait: @escaping @Sendable (Duration) async throws -> Void
    ) -> EstimationFollowUp {
        EstimationFollowUp(
            deadline: startedAt.advanced(by: .seconds(60)), cache: cache,
            isUploading: { false }, now: now, wait: wait)
    }

    // 閉じたあとは、iOS がくれた裏の時間が尽きると止められるので、自分の期限を持たない
    public static func whileClosed(
        cache: any RecordCacheReading,
        isUploading: @escaping @Sendable () async -> Bool,
        now: @escaping @Sendable () -> ContinuousClock.Instant,
        wait: @escaping @Sendable (Duration) async throws -> Void
    ) -> EstimationFollowUp {
        EstimationFollowUp(
            deadline: nil, cache: cache, isUploading: isUploading, now: now, wait: wait)
    }

    public func hasAnythingToFollow() async throws -> Bool {
        if await isUploading() {
            return true
        }
        return try await hasEstimating()
    }

    public func run(sync: () async throws -> SyncResult?) async throws {
        let interval = Duration.seconds(3)
        var wasUploading = false
        while deadline.map({ now() < $0 }) ?? true {
            let uploading = await isUploading()
            // 送り終えた直後は、サーバーが推定を始めたことをまだ取りに行っていないので、もう1回取りに行く
            if !uploading, !wasUploading, try await !hasEstimating() {
                return
            }
            wasUploading = uploading
            try await wait(interval)
            guard let result = try await sync(), result.ending == .finished else { return }
        }
    }

    private init(
        deadline: ContinuousClock.Instant?,
        cache: any RecordCacheReading,
        isUploading: @escaping @Sendable () async -> Bool,
        now: @escaping @Sendable () -> ContinuousClock.Instant,
        wait: @escaping @Sendable (Duration) async throws -> Void
    ) {
        self.deadline = deadline
        self.cache = cache
        self.isUploading = isUploading
        self.now = now
        self.wait = wait
    }

    private let deadline: ContinuousClock.Instant?
    private let cache: any RecordCacheReading
    private let isUploading: @Sendable () async -> Bool
    private let now: @Sendable () -> ContinuousClock.Instant
    private let wait: @Sendable (Duration) async throws -> Void

    private func hasEstimating() async throws -> Bool {
        if try await cache.mealEstimationStatuses().values.contains(.estimating) {
            return true
        }
        return try await cache.dishEstimationStatuses().values.contains(.estimating)
    }
}
