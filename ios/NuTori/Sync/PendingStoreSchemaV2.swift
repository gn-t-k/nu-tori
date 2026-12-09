import Foundation
import SwiftData

/// SwiftData の移行の版の写しなので、形を変えるときはこの版を固めたまま次の版を足す（ADR-0022）
nonisolated enum PendingStoreSchemaV2: VersionedSchema {
    static var versionIdentifier: Schema.Version { Schema.Version(2, 0, 0) }

    static var models: [any PersistentModel.Type] {
        [PendingWriteRow.self, HealthSyncStateRow.self]
    }

    @Model
    nonisolated final class PendingWriteRow {
        @Attribute(.unique) var writeId: UUID
        var enqueuedAt: Date
        var kind: String = ""
        @Attribute(originalName: "operationJSON") var content: Data

        init(writeId: UUID, enqueuedAt: Date, kind: String, content: Data) {
            self.writeId = writeId
            self.enqueuedAt = enqueuedAt
            self.kind = kind
            self.content = content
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
