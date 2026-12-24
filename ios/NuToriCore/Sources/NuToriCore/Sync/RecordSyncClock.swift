public import Foundation

public struct RecordSyncClock: Sendable {
    public let now: @Sendable () -> Date
    public let timeZone: @Sendable () -> TimeZone
    public let monotonicNow: @Sendable () -> ContinuousClock.Instant
    public let wait: @Sendable (Duration) async throws -> Void

    public init(
        now: @escaping @Sendable () -> Date,
        timeZone: @escaping @Sendable () -> TimeZone,
        monotonicNow: @escaping @Sendable () -> ContinuousClock.Instant,
        wait: @escaping @Sendable (Duration) async throws -> Void
    ) {
        self.now = now
        self.timeZone = timeZone
        self.monotonicNow = monotonicNow
        self.wait = wait
    }

    func today() -> CalendarDay {
        CalendarDay(containing: now(), in: timeZone())
    }
}
