import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport

struct RecordKindMock: RecordKind {
    struct Failure: Error, Equatable {}
    struct UnreadableContent: Error {}

    static let borrowedRealName = RecordKindName.accountSettings

    static let change = SyncChange.accountSettings(
        SyncedAccountSettings(
            id: UUID(uuidString: "00000000-0000-4000-8000-0000000000a1")!, sendsUsageData: true,
            showsMealFeedback: nil, remembersFromConversation: nil, remembersHealthConditions: nil,
            remindsMeals: nil, remindsWeight: nil))

    let failure: Failure?

    static func ok() -> RecordKindMock {
        RecordKindMock(failure: nil)
    }

    static func error(_ failure: Failure) -> RecordKindMock {
        RecordKindMock(failure: failure)
    }

    static func entry(recordId: UUID, writeId: UUID = UUID(), ageSeconds: TimeInterval = 0)
        -> PendingEntry
    {
        PendingEntry(
            writeId: writeId,
            enqueuedAt: SyncEngine.fixtureNow.addingTimeInterval(-ageSeconds),
            kind: borrowedRealName,
            content: Data(recordId.uuidString.utf8)
        )
    }

    var synced: any SyncedRecordKind { Synced(failure: failure) }

    func apply(_ changes: [SyncChange], to cache: RecordCacheMock) throws {
        if let failure { throw failure }
        cache.didApply(changes.count, forKind: name)
    }

    func erase(_ cache: RecordCacheMock) throws {
        if let failure { throw failure }
        cache.clearApplied(forKind: name)
    }

    private struct Synced: SyncedRecordKind, RecordKindWrites {
        let name = RecordKindMock.borrowedRealName
        let failure: Failure?

        var writes: (any RecordKindWrites)? { self }

        func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
            if let failure { throw failure }
            guard let recordId = UUID(uuidString: String(decoding: entry.content, as: UTF8.self))
            else { throw UnreadableContent() }
            return .sourceDeletedWeightRecord(writeId: entry.writeId, weightRecordId: recordId)
        }

        func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] {
            []
        }

        func rejection(
            of entry: PendingEntry,
            reason: SyncWriteResult.RejectionReason,
            current: SyncWriteResult.Current?,
            shown: ShownRecords
        ) throws -> KindRejection {
            KindRejection.none
        }
    }
}
