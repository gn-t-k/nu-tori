import Foundation
import NuToriCore
import SwiftData

typealias PendingWriteRow = PendingStoreSchemaV2.PendingWriteRow

extension PendingWriteRow {
    convenience init(entry: PendingEntry) {
        self.init(
            writeId: entry.writeId,
            enqueuedAt: entry.enqueuedAt,
            kind: entry.kind.rawValue,
            content: entry.content
        )
    }

    var entry: PendingEntry? {
        RecordKindName(rawValue: kind).map {
            PendingEntry(writeId: writeId, enqueuedAt: enqueuedAt, kind: $0, content: content)
        }
    }
}
