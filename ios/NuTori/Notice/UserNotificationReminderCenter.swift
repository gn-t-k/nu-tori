import Foundation
import NuToriCore
import UserNotifications

nonisolated struct UserNotificationReminderCenter: RecordReminderCenter {
    static func topicToTurnOff(actionIdentifier: String) -> ReminderTopic? {
        ReminderTopic.allCases.first { $0.turnOffActionIdentifier == actionIdentifier }
    }

    static func registerCategories() {
        UNUserNotificationCenter.current().setNotificationCategories([
            UNNotificationCategory(
                identifier: weightCategoryIdentifier, actions: [turnOffAction(for: .weight)],
                intentIdentifiers: []),
            UNNotificationCategory(
                identifier: mealCategoryIdentifier, actions: [turnOffAction(for: .meals)],
                intentIdentifiers: []),
        ])
    }

    static func tap(on request: UNNotificationRequest) -> ReminderTap? {
        let content = request.content
        if content.categoryIdentifier == weightCategoryIdentifier {
            return UUID(uuidString: request.identifier).map { .missedWeight(noticeId: $0) }
        }
        guard content.categoryIdentifier == mealCategoryIdentifier,
            let stored = content.userInfo[mealPromptKey] as? String,
            let prompt = MealReminderPrompt(rawValue: stored)
        else { return nil }
        return .meal(prompt)
    }

    func permission() async -> NotificationPermission {
        switch await center.notificationSettings().authorizationStatus {
        case .authorized, .provisional, .ephemeral: .permitted
        case .denied: .notPermitted
        case .notDetermined: .notYetRequested
        @unknown default: .notPermitted
        }
    }

    func requestPermission() async throws -> Bool {
        try await center.requestAuthorization(options: [.alert, .sound])
    }

    func scheduledIds() async -> [UUID] {
        await center.pendingNotificationRequests()
            .filter { Self.categoryIdentifiers.contains($0.content.categoryIdentifier) }
            .compactMap { UUID(uuidString: $0.identifier) }
    }

    func deliveredIds() async -> [UUID] {
        await center.deliveredNotifications()
            .filter {
                Self.categoryIdentifiers.contains($0.request.content.categoryIdentifier)
            }
            .compactMap { UUID(uuidString: $0.request.identifier) }
    }

    func schedule(_ reminder: RecordReminder) async throws {
        let content = UNMutableNotificationContent()
        content.title = reminder.title
        content.body = reminder.body
        content.sound = .default
        switch reminder.kind {
        case .missedWeight:
            content.categoryIdentifier = Self.weightCategoryIdentifier
        case .meal(let prompt):
            content.categoryIdentifier = Self.mealCategoryIdentifier
            content.userInfo = [Self.mealPromptKey: prompt.rawValue]
        }
        // タイムゾーンを持たせず、端末が今いる土地の時計の、その日付のその時刻に届ける
        let trigger = UNCalendarNotificationTrigger(
            dateMatching: DateComponents(
                year: reminder.day.year,
                month: reminder.day.month,
                day: reminder.day.day,
                hour: reminder.clockTime.hour,
                minute: reminder.clockTime.minute
            ),
            repeats: false
        )
        try await center.add(
            UNNotificationRequest(
                identifier: reminder.id.uuidString, content: content, trigger: trigger))
    }

    func removeScheduled(ids: [UUID]) async {
        center.removePendingNotificationRequests(withIdentifiers: ids.map(\.uuidString))
    }

    func removeDelivered(ids: [UUID]) async {
        center.removeDeliveredNotifications(withIdentifiers: ids.map(\.uuidString))
    }

    private static func turnOffAction(for topic: ReminderTopic) -> UNNotificationAction {
        UNNotificationAction(
            identifier: topic.turnOffActionIdentifier, title: topic.turnOffActionTitle)
    }

    private static let weightCategoryIdentifier = "missed-weight-record"
    private static let mealCategoryIdentifier = "meal"
    private static let categoryIdentifiers = [weightCategoryIdentifier, mealCategoryIdentifier]
    private static let mealPromptKey = "mealPrompt"

    private var center: UNUserNotificationCenter { .current() }
}

extension ReminderTopic {
    fileprivate nonisolated var turnOffActionIdentifier: String {
        switch self {
        case .meals: "turn-off-meal-reminders"
        case .weight: "turn-off-weight-reminders"
        }
    }

    fileprivate nonisolated var turnOffActionTitle: String {
        switch self {
        case .meals: "食事の通知をオフにする"
        case .weight: "体重の通知をオフにする"
        }
    }
}
