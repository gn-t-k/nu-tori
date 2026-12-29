public struct UsualMealTimes: Hashable, Sendable {
    public let times: [UsualMealTime]

    public init(times: [UsualMealTime]) {
        self.times = times
    }
}

public struct UsualMealTime: Hashable, Sendable {
    public let slot: MealSlot
    public let minuteOfDay: Int
    public let slotMinutes: Range<Int>

    public init(slot: MealSlot, minuteOfDay: Int, slotMinutes: Range<Int>) {
        self.slot = slot
        self.minuteOfDay = minuteOfDay
        self.slotMinutes = slotMinutes
    }
}

public enum MealSlot: String, Hashable, Sendable, CaseIterable {
    case breakfast
    case lunch
    case dinner
}
