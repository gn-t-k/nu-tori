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
}
