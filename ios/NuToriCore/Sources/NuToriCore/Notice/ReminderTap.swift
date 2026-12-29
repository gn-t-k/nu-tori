public import Foundation

public enum ReminderTap: Equatable, Sendable {
    case missedWeight(noticeId: UUID)
    case meal(MealReminderPrompt)
}
