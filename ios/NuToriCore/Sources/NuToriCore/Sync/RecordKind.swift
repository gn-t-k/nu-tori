public import NuToriAPI

public protocol RecordKind<Cache>: Sendable {
    associatedtype Cache

    var synced: any SyncedRecordKind { get }

    func apply(_ changes: [SyncChange], to cache: Cache) throws

    func erase(_ cache: Cache) throws
}

extension RecordKind {
    public var name: RecordKindName { synced.name }
}
