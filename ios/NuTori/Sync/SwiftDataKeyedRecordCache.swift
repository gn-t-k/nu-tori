import NuToriCore
import SwiftData

nonisolated struct SwiftDataKeyedRecordCache<Row: KeyedCacheRow>: KeyedRecordCache {
    let context: ModelContext

    func upsert(_ record: Row.Record) throws {
        if let row = try Row.find(id: Row.id(of: record), in: context) {
            try row.apply(record)
        } else {
            context.insert(try Row(record))
        }
    }

    func remove(id: Row.RecordID) throws {
        if let row = try Row.find(id: id, in: context) {
            context.delete(row)
        }
    }

    func removeAll() throws {
        try context.deleteAll(Row.self)
    }

    func record(id: Row.RecordID) throws -> Row.Record? {
        try Row.find(id: id, in: context)?.record()
    }

    func all() throws -> [Row.Record] {
        try context.fetch(FetchDescriptor<Row>()).compactMap { $0.record() }
    }
}
