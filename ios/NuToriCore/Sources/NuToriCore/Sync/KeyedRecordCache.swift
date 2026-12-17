public protocol KeyedRecordCache<Record, ID> {
    associatedtype Record
    associatedtype ID

    func upsert(_ record: Record) throws

    func remove(id: ID) throws

    func removeAll() throws

    func record(id: ID) throws -> Record?

    func all() throws -> [Record]
}
