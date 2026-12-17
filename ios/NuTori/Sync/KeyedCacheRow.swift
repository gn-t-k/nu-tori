import SwiftData

nonisolated protocol KeyedCacheRow: PersistentModel {
    associatedtype Record
    associatedtype RecordID

    init(_ record: Record) throws

    static func id(of record: Record) -> RecordID

    static func find(id: RecordID, in context: ModelContext) throws -> Self?

    func apply(_ record: Record) throws

    func record() -> Record?
}
