public import NuToriAPI

public struct UsualWeighingTimeSyncing: CacheApplying {
    public static let kindName = RecordKindName.usualWeighingTime

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public init() {}

    public func apply(_ changes: [SyncChange], to cache: any SingleRecordCache<UsualWeighingTime>)
        throws
    {
        if let usualWeighingTime = current(from: changes) {
            try cache.write(usualWeighingTime)
        }
    }

    public func erase(_ cache: any SingleRecordCache<UsualWeighingTime>) throws {
        try cache.clear()
    }

    public func current(from changes: [SyncChange]) -> UsualWeighingTime? {
        var latest: UsualWeighingTime?
        for change in changes {
            if case .usualWeighingTime(let synced) = change {
                latest = UsualWeighingTime(id: synced.id, minuteOfDay: synced.minuteOfDay)
            }
        }
        return latest
    }
}
