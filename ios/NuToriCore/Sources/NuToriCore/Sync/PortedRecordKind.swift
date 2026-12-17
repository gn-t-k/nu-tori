public import NuToriAPI

public struct PortedRecordKind<Syncing: CacheApplying, BoxCache>: RecordKind {
    public init(_ syncing: Syncing, port: @escaping @Sendable (BoxCache) -> Syncing.Cache) {
        self.syncing = syncing
        self.port = port
    }

    public var synced: any SyncedRecordKind { syncing }

    public func apply(_ changes: [SyncChange], to cache: BoxCache) throws {
        try syncing.apply(changes, to: port(cache))
    }

    public func erase(_ cache: BoxCache) throws {
        try syncing.erase(port(cache))
    }

    func cache(in boxCache: BoxCache) -> Syncing.Cache {
        port(boxCache)
    }

    private let syncing: Syncing
    private let port: @Sendable (BoxCache) -> Syncing.Cache
}
