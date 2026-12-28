public import Foundation
public import NuToriAPI

public struct AmountQuestionSyncing: CacheApplying, RecordKindWrites {
    public static let kindName = RecordKindName.amountQuestion

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { self }

    public init() {}

    public func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
        let pending = try PendingAmountQuestionWrite(entry: entry)
        switch pending.write {
        case .answer(let mealId, let grams):
            return .answerAmountQuestion(writeId: pending.writeId, mealId: mealId, grams: grams)
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] { [] }

    public func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection {
        let pending = try PendingAmountQuestionWrite(entry: entry)
        switch (pending.write, current) {
        case (.answer(let mealId, _), .absent):
            return KindRejection(
                rejectedWrite: nil, removingChanges: Self.removing(mealId: mealId))
        case (.answer, .value), (.answer, .deleted), (.answer, nil):
            return KindRejection.none
        }
    }

    func answering(
        _ question: AmountQuestion, grams: Double, enqueuing write: PendingAmountQuestionWrite
    ) throws -> SyncBoxResult {
        let rememberedNoteId =
            question.answer?.grams == grams ? question.answer?.rememberedNoteId : nil
        return SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [
                .amountQuestion(
                    SyncedAmountQuestion(
                        question, answer: .init(grams: grams, rememberedNoteId: rememberedNoteId)))
            ])
    }

    static func removing(mealId: UUID) -> [SyncChange] {
        [.amountQuestionDeletion(mealId: mealId)]
    }

    public func apply(
        _ changes: [SyncChange], to cache: any KeyedRecordCache<AmountQuestion, UUID>
    ) throws {
        for change in changes {
            if case .amountQuestion(let synced) = change {
                try cache.upsert(AmountQuestion(synced))
            } else if case .amountQuestionDeletion(let mealId) = change {
                try cache.remove(id: mealId)
            }
        }
    }

    public func erase(_ cache: any KeyedRecordCache<AmountQuestion, UUID>) throws {
        try cache.removeAll()
    }
}

extension SyncedAmountQuestion {
    fileprivate init(_ question: AmountQuestion, answer: Answer) {
        self.init(
            mealId: question.mealId, ingredientId: question.ingredientId,
            subject: question.subject, estimatedGrams: question.estimatedGrams,
            choices: question.choices.map { .init(label: $0.label, grams: $0.grams) },
            answer: answer)
    }
}

extension AmountQuestion {
    fileprivate init(_ question: SyncedAmountQuestion) {
        self.init(
            mealId: question.mealId, ingredientId: question.ingredientId,
            subject: question.subject, estimatedGrams: question.estimatedGrams,
            choices: question.choices.map { .init(label: $0.label, grams: $0.grams) },
            answer: question.answer.map {
                .init(grams: $0.grams, rememberedNoteId: $0.rememberedNoteId)
            })
    }
}
