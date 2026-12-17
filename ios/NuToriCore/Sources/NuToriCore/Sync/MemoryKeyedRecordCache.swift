import Synchronization

public final class MemoryKeyedRecordCache<Record: Sendable, ID: Hashable & Sendable>:
    KeyedRecordCache, Sendable
{
    public init(id: @escaping @Sendable (Record) -> ID) {
        self.id = id
    }

    public func upsert(_ record: Record) {
        records.withLock { $0[id(record)] = record }
    }

    public func remove(id: ID) {
        records.withLock { $0[id] = nil }
    }

    public func removeAll() {
        records.withLock { $0 = [:] }
    }

    public func record(id: ID) -> Record? {
        records.withLock { $0[id] }
    }

    public func all() -> [Record] {
        records.withLock { Array($0.values) }
    }

    private let id: @Sendable (Record) -> ID
    private let records = Mutex<[ID: Record]>([:])
}
