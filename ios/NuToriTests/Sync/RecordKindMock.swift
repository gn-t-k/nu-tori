import Foundation
import NuToriAPI
import NuToriCore
import SwiftData
import Synchronization

nonisolated struct RecordKindMock: RecordKind {
    nonisolated struct Failure: Error, Equatable {}

    nonisolated final class Log: Sendable {
        var appliedChangeCount: Int { applied.withLock { $0 } }
        var eraseCount: Int { erased.withLock { $0 } }

        fileprivate func didApply(_ count: Int) { applied.withLock { $0 += count } }
        fileprivate func didErase() { erased.withLock { $0 += 1 } }

        private let applied = Mutex(0)
        private let erased = Mutex(0)
    }

    let log: Log
    let failure: Failure?

    static func ok(log: Log = Log()) -> RecordKindMock {
        RecordKindMock(log: log, failure: nil)
    }

    static func error(_ failure: Failure, log: Log = Log()) -> RecordKindMock {
        RecordKindMock(log: log, failure: failure)
    }

    static func entry(writeId: UUID = UUID(), enqueuedAt: Date = Date(timeIntervalSince1970: 0))
        -> PendingEntry
    {
        PendingEntry(
            writeId: writeId, enqueuedAt: enqueuedAt, kind: Self.name, content: Data([0x01]))
    }

    static let name = RecordKindName.accountSettings
    static let change = SyncChange.accountSettings(
        SyncedAccountSettings(
            id: UUID(), sendsUsageData: true, showsMealFeedback: nil,
            remembersFromConversation: nil, remembersHealthConditions: nil, remindsMeals: nil,
            remindsWeight: nil
        ))

    var synced: any SyncedRecordKind { Synced() }

    func apply(_ changes: [SyncChange], to cache: ModelContext) throws {
        if let failure { throw failure }
        log.didApply(changes.count)
    }

    func erase(_ cache: ModelContext) throws {
        if let failure { throw failure }
        log.didErase()
    }

    private nonisolated struct Synced: SyncedRecordKind, RecordKindWrites {
        let name = RecordKindMock.name

        var writes: (any RecordKindWrites)? { self }

        func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
            .sourceDeletedWeightRecord(writeId: entry.writeId, weightRecordId: UUID())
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
