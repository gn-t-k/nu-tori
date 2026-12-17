public import Foundation

public enum ReminderLanding: Equatable, Sendable {
    case notice(id: UUID)
    case timelineEnd
}
