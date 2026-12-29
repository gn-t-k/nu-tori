import NuToriCore
import Synchronization

final class MealReminderHistoryStoreMock: MealReminderHistoryStore, Sendable {
    static func ok(_ history: MealReminderHistory = .empty) -> MealReminderHistoryStoreMock {
        MealReminderHistoryStoreMock(history)
    }

    func read() -> MealReminderHistory {
        storage.withLock { $0 }
    }

    func write(_ history: MealReminderHistory) {
        storage.withLock { $0 = history }
    }

    private let storage: Mutex<MealReminderHistory>

    private init(_ history: MealReminderHistory) {
        storage = Mutex(history)
    }
}
