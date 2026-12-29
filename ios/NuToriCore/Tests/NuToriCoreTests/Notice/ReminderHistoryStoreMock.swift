import NuToriCore
import Synchronization

final class ReminderHistoryStoreMock: ReminderHistoryStore, Sendable {
    static func ok(_ history: ReminderHistory = .empty) -> ReminderHistoryStoreMock {
        ReminderHistoryStoreMock(history)
    }

    func read() -> ReminderHistory {
        storage.withLock { $0 }
    }

    func write(_ history: ReminderHistory) {
        storage.withLock { $0 = history }
    }

    private let storage: Mutex<ReminderHistory>

    private init(_ history: ReminderHistory) {
        storage = Mutex(history)
    }
}
