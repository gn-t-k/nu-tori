import SwiftData

nonisolated protocol SingleCacheRow: PersistentModel {
    associatedtype Record

    init(_ record: Record) throws

    func apply(_ record: Record) throws

    func record() -> Record?
}
