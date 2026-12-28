public import Foundation
public import NuToriAPI

public struct AiUtteranceSyncing: CacheApplying, RecordKindWrites {
    public static let kindName = RecordKindName.aiUtterance

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { self }

    public init() {}

    public func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
        let pending = try PendingAiUtteranceWrite(entry: entry)
        switch pending.write {
        case .undoMealCorrections(let aiUtteranceId):
            return .undoMealCorrections(writeId: pending.writeId, aiUtteranceId: aiUtteranceId)
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] { [] }

    public func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection { .none }

    public func undoingMealCorrections(
        of reply: AiUtterance, enqueuing write: PendingAiUtteranceWrite
    ) throws -> SyncBoxResult? {
        guard reply.mealCorrectionsUndo == .available else { return nil }
        let undone = SyncChange.aiUtterance(
            SyncedAiUtterance(
                id: reply.id, body: reply.body, sentTextId: reply.sentTextId,
                mealIds: reply.mealIds, mealCorrections: reply.mealCorrections,
                mealCorrectionsUndo: .undone))
        return SyncBoxResult(enqueuing: [try write.entry()], changes: [undone])
    }

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<AiUtterance, UUID>)
        throws
    {
        for utterance in current(from: changes) {
            try cache.upsert(utterance)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<AiUtterance, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> [AiUtterance] {
        changes.compactMap { change in
            guard case .aiUtterance(let synced) = change else { return nil }
            return AiUtterance(
                id: synced.id, body: synced.body, sentTextId: synced.sentTextId,
                mealIds: synced.mealIds, mealCorrections: synced.mealCorrections,
                mealCorrectionsUndo: synced.mealCorrectionsUndo)
        }
    }
}
