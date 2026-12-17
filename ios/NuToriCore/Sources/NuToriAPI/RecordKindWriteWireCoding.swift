import Foundation

protocol RecordKindWriteWireCoding: RecordKindWireCoding {
    func wire(of write: SyncWrite) -> SyncWrite.Wire?

    #if DEBUG
        func sentWrite(_ wire: Components.Schemas.SyncWrite) throws -> SyncWrite?
    #endif
}

extension SyncWrite {
    struct Wire {
        let recordId: UUID
        let body: Components.Schemas.SyncWrite
    }
}

#if DEBUG
    extension RecordKindWriteWireCoding {
        func uuid(_ value: String) throws -> UUID {
            try SentSyncWrites.uuid(value)
        }

        func knownTimeZone(_ identifier: String) throws -> TimeZone {
            try SentSyncWrites.knownTimeZone(identifier)
        }
    }
#endif
