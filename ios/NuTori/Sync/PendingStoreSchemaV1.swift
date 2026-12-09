import Foundation
import SwiftData

/// SwiftData の移行の版の写しなので、固めたまま直さない（ADR-0022）
nonisolated enum PendingStoreSchemaV1: VersionedSchema {
    static var versionIdentifier: Schema.Version { Schema.Version(1, 0, 0) }

    static var models: [any PersistentModel.Type] {
        [PendingWriteRow.self, HealthSyncStateRow.self]
    }

    @Model
    nonisolated final class PendingWriteRow {
        @Attribute(.unique) var writeId: UUID
        var enqueuedAt: Date
        var operationJSON: Data

        init(writeId: UUID, enqueuedAt: Date, operationJSON: Data) {
            self.writeId = writeId
            self.enqueuedAt = enqueuedAt
            self.operationJSON = operationJSON
        }
    }

    @Model
    nonisolated final class HealthSyncStateRow {
        @Attribute(.unique) var singletonKey: String
        var anchorData: Data?
        var hasWrittenCachedManualRecords: Bool

        init(singletonKey: String, anchorData: Data?, hasWrittenCachedManualRecords: Bool) {
            self.singletonKey = singletonKey
            self.anchorData = anchorData
            self.hasWrittenCachedManualRecords = hasWrittenCachedManualRecords
        }
    }
}
