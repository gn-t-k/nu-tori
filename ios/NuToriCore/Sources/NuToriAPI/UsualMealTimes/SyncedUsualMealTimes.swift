public struct SyncedUsualMealTimes: Sendable, Equatable {
    public let times: [Time]

    public init(times: [Time]) {
        self.times = times
    }

    public struct Time: Sendable, Equatable {
        public let slot: SyncedMealSlot
        public let minuteOfDay: Int
        public let slotStartMinuteOfDay: Int
        public let slotEndMinuteOfDay: Int

        public init(
            slot: SyncedMealSlot, minuteOfDay: Int, slotStartMinuteOfDay: Int,
            slotEndMinuteOfDay: Int
        ) {
            self.slot = slot
            self.minuteOfDay = minuteOfDay
            self.slotStartMinuteOfDay = slotStartMinuteOfDay
            self.slotEndMinuteOfDay = slotEndMinuteOfDay
        }
    }
}
