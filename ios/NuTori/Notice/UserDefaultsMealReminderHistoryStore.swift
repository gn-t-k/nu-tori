import Foundation
import NuToriCore

// UserDefaults はスレッドセーフだが、この SDK では Sendable の宣言が無い
nonisolated struct UserDefaultsMealReminderHistoryStore: MealReminderHistoryStore,
    @unchecked Sendable
{
    let defaults: UserDefaults

    func read() -> MealReminderHistory {
        MealReminderHistory(
            lastOpenedAt: date(Key.lastOpenedAt),
            scheduledFireDates: defaults.array(forKey: Key.scheduledFireDates) as? [Date] ?? [],
            firstNotifiedAt: date(Key.firstNotifiedAt), lastNotifiedAt: date(Key.lastNotifiedAt))
    }

    func write(_ history: MealReminderHistory) {
        defaults.set(history.lastOpenedAt, forKey: Key.lastOpenedAt)
        defaults.set(history.scheduledFireDates, forKey: Key.scheduledFireDates)
        defaults.set(history.firstNotifiedAt, forKey: Key.firstNotifiedAt)
        defaults.set(history.lastNotifiedAt, forKey: Key.lastNotifiedAt)
    }

    private func date(_ key: String) -> Date? {
        defaults.object(forKey: key) as? Date
    }

    enum Key {
        static let lastOpenedAt = "mealReminder.lastOpenedAt"
        static let scheduledFireDates = "mealReminder.scheduledFireDates"
        static let firstNotifiedAt = "mealReminder.firstNotifiedAt"
        static let lastNotifiedAt = "mealReminder.lastNotifiedAt"
    }
}
