public protocol SingleRecordCache<Record> {
    associatedtype Record

    func read() throws -> Record?

    func write(_ record: Record) throws

    func clear() throws
}
