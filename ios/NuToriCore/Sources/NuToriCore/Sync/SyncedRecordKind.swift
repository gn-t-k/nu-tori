public protocol SyncedRecordKind: Sendable {
    var name: RecordKindName { get }

    var writes: (any RecordKindWrites)? { get }
}
