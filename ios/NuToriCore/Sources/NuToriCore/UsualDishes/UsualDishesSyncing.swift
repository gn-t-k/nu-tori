public import NuToriAPI

public struct UsualDishesSyncing: CacheApplying {
    public static let kindName = RecordKindName.usualDishes

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public init() {}

    public func apply(_ changes: [SyncChange], to cache: any SingleRecordCache<UsualDishes>) throws
    {
        switch update(from: changes) {
        case .replace(let usualDishes) where !usualDishes.dishIds.isEmpty:
            try cache.write(usualDishes)
        case .replace, .clear:
            try cache.clear()
        case nil:
            break
        }
    }

    public func erase(_ cache: any SingleRecordCache<UsualDishes>) throws {
        try cache.clear()
    }

    private enum Update {
        case replace(UsualDishes)
        case clear
    }

    private func update(from changes: [SyncChange]) -> Update? {
        var latest: Update?
        for change in changes {
            if case .usualDishes(let synced) = change {
                latest = .replace(UsualDishes(dishIds: synced.dishIds))
            } else if case .usualDishesAbsence = change {
                latest = .clear
            }
        }
        return latest
    }
}
