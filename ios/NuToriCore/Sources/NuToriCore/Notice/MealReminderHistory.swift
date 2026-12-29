public import Foundation

public struct MealReminderHistory: Equatable, Sendable {
    public private(set) var lastOpenedAt: Date?
    public private(set) var nextFireDate: Date?
    public private(set) var firstNotifiedAt: Date?

    public init(lastOpenedAt: Date?, nextFireDate: Date?, firstNotifiedAt: Date?) {
        self.lastOpenedAt = lastOpenedAt
        self.nextFireDate = nextFireDate
        self.firstNotifiedAt = firstNotifiedAt
    }

    public static let empty = MealReminderHistory(
        lastOpenedAt: nil, nextFireDate: nil, firstNotifiedAt: nil)

    mutating func noteOpened(at now: Date) {
        noteFired(by: now)
        lastOpenedAt = now
    }

    mutating func noteScheduled(next fireDate: Date?, at now: Date) {
        noteFired(by: now)
        nextFireDate = fireDate
    }

    private mutating func noteFired(by now: Date) {
        guard firstNotifiedAt == nil, let nextFireDate, nextFireDate <= now else { return }
        firstNotifiedAt = nextFireDate
    }
}

public protocol MealReminderHistoryStore: Sendable {
    func read() -> MealReminderHistory

    func write(_ history: MealReminderHistory)
}
