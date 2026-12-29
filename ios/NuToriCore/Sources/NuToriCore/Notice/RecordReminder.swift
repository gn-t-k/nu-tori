public import Foundation

public struct RecordReminder: Hashable, Sendable {
    public let id: UUID
    public let kind: Kind
    public let day: CalendarDay
    public let clockTime: ClockTime
    public let fireDate: Date
    public let title: String
    public let body: String

    public enum Kind: Hashable, Sendable {
        case missedWeight
        case meal(MealReminderPrompt)
    }
}

public enum MealReminderPrompt: String, Hashable, Sendable, CaseIterable {
    case habit
    case breakfast
    case lunch
    case dinner

    init(_ slot: MealSlot) {
        self =
            switch slot {
            case .breakfast: .breakfast
            case .lunch: .lunch
            case .dinner: .dinner
            }
    }
}
