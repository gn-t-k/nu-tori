public import Foundation

public struct ReminderHistory: Equatable, Sendable {
    public private(set) var lastOpenedAt: Date?
    public private(set) var meals: Notifications
    public private(set) var weight: Notifications

    public init(lastOpenedAt: Date?, meals: Notifications, weight: Notifications) {
        self.lastOpenedAt = lastOpenedAt
        self.meals = meals
        self.weight = weight
    }

    public static let empty = ReminderHistory(lastOpenedAt: nil, meals: .none, weight: .none)

    mutating func noteOpened(at now: Date) {
        lastOpenedAt = now
    }

    mutating func noteFired(by now: Date) {
        meals.noteFired(by: now)
        weight.noteFired(by: now)
    }

    mutating func noteScheduled(mealsAt mealDates: [Date], weightAt weightDates: [Date]) {
        meals.scheduledFireDates = mealDates
        weight.scheduledFireDates = weightDates
    }

    public struct Notifications: Equatable, Sendable {
        public fileprivate(set) var scheduledFireDates: [Date]
        public private(set) var firstNotifiedAt: Date?
        public private(set) var lastNotifiedAt: Date?

        public init(scheduledFireDates: [Date], firstNotifiedAt: Date?, lastNotifiedAt: Date?) {
            self.scheduledFireDates = scheduledFireDates
            self.firstNotifiedAt = firstNotifiedAt
            self.lastNotifiedAt = lastNotifiedAt
        }

        public static let none = Notifications(
            scheduledFireDates: [], firstNotifiedAt: nil, lastNotifiedAt: nil)

        fileprivate mutating func noteFired(by now: Date) {
            let fired = scheduledFireDates.filter { $0 <= now }
            scheduledFireDates.removeAll { $0 <= now }
            firstNotifiedAt = firstNotifiedAt ?? fired.min()
            lastNotifiedAt = fired.max() ?? lastNotifiedAt
        }
    }
}

public protocol ReminderHistoryStore: Sendable {
    func read() -> ReminderHistory

    func write(_ history: ReminderHistory)
}
