public import Foundation

public struct MealReminderHistory: Equatable, Sendable {
    public private(set) var lastOpenedAt: Date?
    public private(set) var scheduledFireDates: [Date]
    public private(set) var firstNotifiedAt: Date?
    public private(set) var lastNotifiedAt: Date?

    public init(
        lastOpenedAt: Date?, scheduledFireDates: [Date], firstNotifiedAt: Date?,
        lastNotifiedAt: Date?
    ) {
        self.lastOpenedAt = lastOpenedAt
        self.scheduledFireDates = scheduledFireDates
        self.firstNotifiedAt = firstNotifiedAt
        self.lastNotifiedAt = lastNotifiedAt
    }

    public static let empty = MealReminderHistory(
        lastOpenedAt: nil, scheduledFireDates: [], firstNotifiedAt: nil, lastNotifiedAt: nil)

    mutating func noteOpened(at now: Date) {
        lastOpenedAt = now
    }

    mutating func noteFired(by now: Date) {
        let fired = scheduledFireDates.filter { $0 <= now }
        scheduledFireDates.removeAll { $0 <= now }
        firstNotifiedAt = firstNotifiedAt ?? fired.min()
        lastNotifiedAt = fired.max() ?? lastNotifiedAt
    }

    mutating func noteScheduled(at fireDates: [Date]) {
        scheduledFireDates = fireDates
    }
}

public protocol MealReminderHistoryStore: Sendable {
    func read() -> MealReminderHistory

    func write(_ history: MealReminderHistory)
}
