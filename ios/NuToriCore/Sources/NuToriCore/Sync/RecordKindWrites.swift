public import NuToriAPI

public protocol RecordKindWrites: Sendable {
    func syncWrite(for entry: PendingEntry) throws -> SyncWrite

    func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record]

    func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection

    func keepingUnsent(
        over changes: [SyncChange], unsentEntries: () throws -> [PendingEntry]
    ) throws -> [SyncChange]
}

extension RecordKindWrites {
    public func keepingUnsent(
        over changes: [SyncChange], unsentEntries: () throws -> [PendingEntry]
    ) throws -> [SyncChange] {
        changes
    }
}
