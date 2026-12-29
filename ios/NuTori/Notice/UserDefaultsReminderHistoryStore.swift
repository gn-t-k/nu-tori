import Foundation
import NuToriCore

// UserDefaults はスレッドセーフだが、この SDK では Sendable の宣言が無い
nonisolated struct UserDefaultsReminderHistoryStore: ReminderHistoryStore, @unchecked Sendable {
    let defaults: UserDefaults

    func read() -> ReminderHistory {
        ReminderHistory(
            lastOpenedAt: date(Key.lastOpenedAt), meals: notifications(.meals),
            weight: notifications(.weight))
    }

    func write(_ history: ReminderHistory) {
        defaults.set(history.lastOpenedAt, forKey: Key.lastOpenedAt)
        write(history.meals, for: .meals)
        write(history.weight, for: .weight)
    }

    private func notifications(_ keys: Key.Notifications) -> ReminderHistory.Notifications {
        ReminderHistory.Notifications(
            scheduledFireDates: defaults.array(forKey: keys.scheduledFireDates) as? [Date] ?? [],
            firstNotifiedAt: date(keys.firstNotifiedAt), lastNotifiedAt: date(keys.lastNotifiedAt))
    }

    private func write(
        _ notifications: ReminderHistory.Notifications, for keys: Key.Notifications
    ) {
        defaults.set(notifications.scheduledFireDates, forKey: keys.scheduledFireDates)
        defaults.set(notifications.firstNotifiedAt, forKey: keys.firstNotifiedAt)
        defaults.set(notifications.lastNotifiedAt, forKey: keys.lastNotifiedAt)
    }

    private func date(_ key: String) -> Date? {
        defaults.object(forKey: key) as? Date
    }

    private nonisolated enum Key {
        static let lastOpenedAt = "mealReminder.lastOpenedAt"

        nonisolated enum Notifications: String {
            case meals = "mealReminder"
            case weight = "weightReminder"

            var scheduledFireDates: String { "\(rawValue).scheduledFireDates" }
            var firstNotifiedAt: String { "\(rawValue).firstNotifiedAt" }
            var lastNotifiedAt: String { "\(rawValue).lastNotifiedAt" }
        }
    }
}
