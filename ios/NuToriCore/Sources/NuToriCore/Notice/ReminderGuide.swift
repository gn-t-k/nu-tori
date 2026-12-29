public import Foundation

public struct ReminderGuide: Hashable, Sendable {
    public let topic: ReminderTopic
    public let notifiedAt: Date
    public let day: CalendarDay

    public static func guides(
        history: ReminderHistory, settings: AccountSettings?, timeZone: TimeZone
    ) -> [ReminderGuide] {
        ReminderTopic.allCases.compactMap { topic in
            guard topic.isOn(settings),
                let notifiedAt = topic.notifications(history).firstNotifiedAt
            else { return nil }
            return ReminderGuide(
                topic: topic, notifiedAt: notifiedAt,
                day: CalendarDay(containing: notifiedAt, in: timeZone))
        }
    }
}

public enum ReminderTopic: String, Hashable, Sendable, CaseIterable {
    case meals
    case weight

    public var turningOff: UserEdit {
        switch self {
        case .meals: .setRemindsMeals(false)
        case .weight: .setRemindsWeight(false)
        }
    }

    fileprivate func isOn(_ settings: AccountSettings?) -> Bool {
        switch self {
        case .meals: AccountSettings.remindsMeals(settings)
        case .weight: AccountSettings.remindsWeight(settings)
        }
    }

    fileprivate func notifications(_ history: ReminderHistory) -> ReminderHistory.Notifications {
        switch self {
        case .meals: history.meals
        case .weight: history.weight
        }
    }
}
