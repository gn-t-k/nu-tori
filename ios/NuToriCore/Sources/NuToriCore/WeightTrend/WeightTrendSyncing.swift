public import NuToriAPI

public struct WeightTrendSyncing: CacheApplying {
    public static let kindName = RecordKindName.weightTrend

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public enum Update: Sendable, Equatable {
        case replace(WeightTrend)
        case clear
    }

    public init() {}

    public func apply(_ changes: [SyncChange], to cache: any SingleRecordCache<WeightTrend>) throws
    {
        switch update(from: changes) {
        case .replace(let trend) where !trend.days.isEmpty:
            try cache.write(trend)
        case .replace, .clear:
            try cache.clear()
        case nil:
            break
        }
    }

    public func erase(_ cache: any SingleRecordCache<WeightTrend>) throws {
        try cache.clear()
    }

    public func update(from changes: [SyncChange]) -> Update? {
        var latest: Update?
        for change in changes {
            if case .weightTrend(let synced) = change {
                latest = .replace(
                    WeightTrend(
                        days: synced.days.compactMap { day in
                            CalendarDay(yearMonthDay: day.calendarDay).map {
                                WeightTrend.Day(day: $0, kilograms: day.trendKilograms)
                            }
                        }))
            } else if case .weightTrendAbsence = change {
                latest = .clear
            }
        }
        return latest
    }
}
