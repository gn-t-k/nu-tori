public import NuToriAPI

public protocol CacheApplying: SyncedRecordKind {
    associatedtype Cache

    static var kindName: RecordKindName { get }

    func apply(_ changes: [SyncChange], to cache: Cache) throws

    func erase(_ cache: Cache) throws
}
