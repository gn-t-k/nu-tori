public import Foundation

public struct MealReminderGuide: Hashable, Sendable {
    public let notifiedAt: Date
    public let day: CalendarDay

    public init?(firstNotifiedAt: Date?, settings: AccountSettings?, timeZone: TimeZone) {
        guard let firstNotifiedAt, AccountSettings.remindsMeals(settings) else { return nil }
        notifiedAt = firstNotifiedAt
        day = CalendarDay(containing: firstNotifiedAt, in: timeZone)
    }
}
