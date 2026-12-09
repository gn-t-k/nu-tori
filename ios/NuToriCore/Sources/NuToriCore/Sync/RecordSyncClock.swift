public import Foundation

public struct RecordSyncClock: Sendable {
    public let now: @Sendable () -> Date
    public let monotonicNow: @Sendable () -> ContinuousClock.Instant
    public let wait: @Sendable (Duration) async throws -> Void

    public init(
        now: @escaping @Sendable () -> Date,
        monotonicNow: @escaping @Sendable () -> ContinuousClock.Instant,
        wait: @escaping @Sendable (Duration) async throws -> Void
    ) {
        self.now = now
        self.monotonicNow = monotonicNow
        self.wait = wait
    }
}
