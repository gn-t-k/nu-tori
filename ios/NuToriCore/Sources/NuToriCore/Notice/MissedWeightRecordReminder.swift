public import Foundation

public struct MissedWeightRecordReminder: Hashable, Sendable {
    public let id: UUID
    public let day: CalendarDay
    public let clockTime: ClockTime
    public let fireDate: Date
    public let body: String
}
