import Foundation

public struct PersonalNoteReadingFollowUp: Sendable {
    public init(
        repliedAt: ContinuousClock.Instant,
        cache: any RecordCacheReading,
        now: @escaping @Sendable () -> ContinuousClock.Instant,
        wait: @escaping @Sendable (Duration) async throws -> Void
    ) {
        self.repliedAt = repliedAt
        self.cache = cache
        self.now = now
        self.wait = wait
    }

    public func run(sync: () async throws -> SyncResult?) async throws {
        guard let sentTextId = try await sentTextAwaitingReading() else { return }
        let giveUpAt = repliedAt.advanced(by: Self.longestWait)
        while now() < giveUpAt, try await !isRead(sentTextId) {
            try await wait(Self.pullInterval)
            guard let result = try await sync(), result.ending == .finished else { return }
        }
    }

    private static let pullInterval = Duration.seconds(3)
    private static let longestWait = Duration.seconds(15)

    private let repliedAt: ContinuousClock.Instant
    private let cache: any RecordCacheReading
    private let now: @Sendable () -> ContinuousClock.Instant
    private let wait: @Sendable (Duration) async throws -> Void

    private func sentTextAwaitingReading() async throws -> UUID? {
        guard RememberingSetting(try await cache.accountSettings()).remembersFromConversation,
            let latest = try await cache.sentTexts().max(by: { $0.sentAt < $1.sentAt }),
            try await cache.sentTextStatuses()[latest.id]?.reply == .replied
        else { return nil }
        return latest.id
    }

    private func isRead(_ sentTextId: UUID) async throws -> Bool {
        try await cache.personalNoteReadings().contains { $0.sentTextId == sentTextId }
    }
}
