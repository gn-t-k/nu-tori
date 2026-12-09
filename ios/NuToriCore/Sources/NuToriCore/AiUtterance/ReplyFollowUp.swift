public import Foundation

/// 送ってから1分まで数秒おきに取りに行き（#26）、見守る要求がつながっている文章のためには取りに行かない（#29）
public struct ReplyFollowUp: Sendable {
    public init(
        sentAt: ContinuousClock.Instant,
        now: @escaping @Sendable () -> ContinuousClock.Instant,
        wait: @escaping @Sendable (Duration) async throws -> Void
    ) {
        self.sentAt = sentAt
        self.now = now
        self.wait = wait
    }

    public func run(
        awaiting: () async throws -> Set<UUID>,
        watching: () async -> Set<UUID>,
        sync: () async throws -> SyncResult?
    ) async throws {
        let interval = Duration.seconds(3)
        let deadline = sentAt.advanced(by: .seconds(60))
        while try await !awaiting().isEmpty, now() < deadline {
            try await wait(interval)
            let unwatched = try await awaiting().subtracting(await watching())
            guard !unwatched.isEmpty else { continue }
            guard let result = try await sync(), result.ending == .finished else { return }
        }
    }

    private let sentAt: ContinuousClock.Instant
    private let now: @Sendable () -> ContinuousClock.Instant
    private let wait: @Sendable (Duration) async throws -> Void
}
