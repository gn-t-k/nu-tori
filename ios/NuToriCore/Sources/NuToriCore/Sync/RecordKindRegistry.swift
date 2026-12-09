public struct RecordKindRegistry<Cache>: Sendable {
    public let kinds: [any RecordKind<Cache>]

    public init(_ kinds: [any RecordKind<Cache>]) {
        let names = kinds.map(\.name)
        precondition(
            names == names.sorted() && Set(names).count == names.count, "登録簿は名前の順で、名前は重ならない")
        self.kinds = kinds
    }

    public func kind(named name: RecordKindName) -> (any RecordKind<Cache>)? {
        kinds.first { $0.name == name }
    }

    public func port<Syncing: CacheApplying>(_ kind: Syncing.Type, in cache: Cache) throws
        -> Syncing.Cache
    {
        for registered in kinds {
            if let ported = registered as? PortedRecordKind<Syncing, Cache> {
                return ported.cache(in: cache)
            }
        }
        throw UnknownRecordKindError.notRegistered(Syncing.kindName)
    }

    public var names: Set<RecordKindName> {
        Set(kinds.map(\.name))
    }

    public var synced: [any SyncedRecordKind] {
        kinds.map(\.synced)
    }
}
