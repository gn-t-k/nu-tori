public struct EstimationFollowUp: Sendable {
    public static func whileOpen(
        startedAt: ContinuousClock.Instant,
        cache: any RecordCacheReading,
        now: @escaping @Sendable () -> ContinuousClock.Instant,
        wait: @escaping @Sendable (Duration) async throws -> Void
    ) -> EstimationFollowUp {
        EstimationFollowUp(
            deadline: startedAt.advanced(by: .seconds(60)), cache: cache,
            isSending: { false }, now: now, wait: wait)
    }

    // 閉じたあとは、iOS がくれた裏の時間が尽きると止められるので、自分の期限を持たない
    public static func whileClosed(
        cache: any RecordCacheReading,
        isSending: @escaping @Sendable () async -> Bool,
        now: @escaping @Sendable () -> ContinuousClock.Instant,
        wait: @escaping @Sendable (Duration) async throws -> Void
    ) -> EstimationFollowUp {
        EstimationFollowUp(
            deadline: nil, cache: cache, isSending: isSending, now: now, wait: wait)
    }

    public func hasAnythingToFollow() async throws -> Bool {
        if await isSending() {
            return true
        }
        return try await hasEstimating()
    }

    public func run(sync: () async throws -> SyncResult?) async throws {
        let interval = Duration.seconds(3)
        var wasSendingBeforeSync = false
        while try await isWithinDeadline() {
            let sending = await isSending()
            if !sending, !wasSendingBeforeSync, try await !hasEstimating() {
                return
            }
            wasSendingBeforeSync = sending
            try await wait(interval)
            guard let result = try await sync(), result.ending == .finished else { return }
        }
    }

    private init(
        deadline: ContinuousClock.Instant?,
        cache: any RecordCacheReading,
        isSending: @escaping @Sendable () async -> Bool,
        now: @escaping @Sendable () -> ContinuousClock.Instant,
        wait: @escaping @Sendable (Duration) async throws -> Void
    ) {
        self.deadline = deadline
        self.cache = cache
        self.isSending = isSending
        self.now = now
        self.wait = wait
    }

    private let deadline: ContinuousClock.Instant?
    private let cache: any RecordCacheReading
    private let isSending: @Sendable () async -> Bool
    private let now: @Sendable () -> ContinuousClock.Instant
    private let wait: @Sendable (Duration) async throws -> Void

    // サーバーは、食事の推定を間を空けて3回まで試みる。最後の失敗でやり直しのボタンを出せるよう、やり直しているあいだは期限を延ばす
    private func isWithinDeadline() async throws -> Bool {
        guard let deadline, now() >= deadline else { return true }
        guard now() < deadline.advanced(by: .seconds(120)) else { return false }
        return try await cache.mealEstimationStatuses().values.contains(.retrying)
    }

    private func hasEstimating() async throws -> Bool {
        if try await cache.mealEstimationStatuses().values.contains(where: {
            $0 == .estimating || $0 == .retrying
        }) {
            return true
        }
        return try await cache.dishEstimationStatuses().values.contains {
            $0.stage == .estimating
        }
    }
}
