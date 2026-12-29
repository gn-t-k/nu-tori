import Foundation
import NuToriCore

// UserDefaults はスレッドセーフだが、この SDK では Sendable の宣言が無い
nonisolated struct UserDefaultsMealReminderHistoryStore: MealReminderHistoryStore,
    @unchecked Sendable
{
    let defaults: UserDefaults

    func read() -> MealReminderHistory {
        MealReminderHistory(
            lastOpenedAt: date(Key.lastOpenedAt), nextFireDate: date(Key.nextFireDate),
            firstNotifiedAt: date(Key.firstNotifiedAt))
    }

    func write(_ history: MealReminderHistory) {
        defaults.set(history.lastOpenedAt, forKey: Key.lastOpenedAt)
        defaults.set(history.nextFireDate, forKey: Key.nextFireDate)
        defaults.set(history.firstNotifiedAt, forKey: Key.firstNotifiedAt)
    }

    private func date(_ key: String) -> Date? {
        defaults.object(forKey: key) as? Date
    }

    enum Key {
        static let lastOpenedAt = "mealReminder.lastOpenedAt"
        static let nextFireDate = "mealReminder.nextFireDate"
        static let firstNotifiedAt = "mealReminder.firstNotifiedAt"
    }
}
