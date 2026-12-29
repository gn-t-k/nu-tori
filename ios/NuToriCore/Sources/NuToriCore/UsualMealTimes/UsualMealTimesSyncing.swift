public import NuToriAPI

public struct UsualMealTimesSyncing: CacheApplying {
    public static let kindName = RecordKindName.usualMealTimes

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public init() {}

    public func apply(_ changes: [SyncChange], to cache: any SingleRecordCache<UsualMealTimes>)
        throws
    {
        switch update(from: changes) {
        case .replace(let usualMealTimes):
            try cache.write(usualMealTimes)
        case .clear:
            try cache.clear()
        case nil:
            break
        }
    }

    public func erase(_ cache: any SingleRecordCache<UsualMealTimes>) throws {
        try cache.clear()
    }

    private enum Update {
        case replace(UsualMealTimes)
        case clear
    }

    private func update(from changes: [SyncChange]) -> Update? {
        var latest: Update?
        for change in changes {
            if case .usualMealTimes(let synced) = change {
                latest = .replace(
                    UsualMealTimes(times: synced.times.compactMap(UsualMealTime.init)))
            } else if case .usualMealTimesAbsence = change {
                latest = .clear
            }
        }
        return latest
    }
}

extension UsualMealTime {
    fileprivate init?(_ synced: SyncedUsualMealTimes.Time) {
        guard synced.slotStartMinuteOfDay < synced.slotEndMinuteOfDay else { return nil }
        self.init(
            slot: MealSlot(synced.slot), minuteOfDay: synced.minuteOfDay,
            slotMinutes: synced.slotStartMinuteOfDay..<synced.slotEndMinuteOfDay)
    }
}

extension MealSlot {
    fileprivate init(_ synced: SyncedUsualMealTimes.Slot) {
        self =
            switch synced {
            case .breakfast: .breakfast
            case .lunch: .lunch
            case .dinner: .dinner
            }
    }
}
