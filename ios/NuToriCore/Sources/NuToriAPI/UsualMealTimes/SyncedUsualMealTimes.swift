public struct SyncedUsualMealTimes: Sendable, Equatable {
    public let times: [Time]

    public init(times: [Time]) {
        self.times = times
    }

    public struct Time: Sendable, Equatable {
        public let slot: Slot
        public let minuteOfDay: Int
        public let slotStartMinuteOfDay: Int
        public let slotEndMinuteOfDay: Int

        public init(
            slot: Slot, minuteOfDay: Int, slotStartMinuteOfDay: Int, slotEndMinuteOfDay: Int
        ) {
            self.slot = slot
            self.minuteOfDay = minuteOfDay
            self.slotStartMinuteOfDay = slotStartMinuteOfDay
            self.slotEndMinuteOfDay = slotEndMinuteOfDay
        }
    }

    public enum Slot: String, Sendable, Equatable {
        case breakfast
        case lunch
        case dinner
    }
}
