import NuToriCore
import SwiftData

nonisolated struct SwiftDataSingleRecordCache<Row: SingleCacheRow>: SingleRecordCache {
    let context: ModelContext

    func read() throws -> Row.Record? {
        try row()?.record()
    }

    func write(_ record: Row.Record) throws {
        if let row = try row() {
            try row.apply(record)
        } else {
            context.insert(try Row(record))
        }
    }

    func clear() throws {
        try context.deleteAll(Row.self)
    }

    private func row() throws -> Row? {
        var descriptor = FetchDescriptor<Row>()
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }
}
