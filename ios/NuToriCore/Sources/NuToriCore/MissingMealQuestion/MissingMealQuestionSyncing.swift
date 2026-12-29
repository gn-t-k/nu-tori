public import Foundation
public import NuToriAPI

public struct MissingMealQuestionSyncing: CacheApplying, RecordKindWrites {
    public static let kindName = RecordKindName.missingMealQuestion

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { self }

    public init() {}

    public func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
        let pending = try PendingMissingMealQuestionWrite(entry: entry)
        switch pending.write {
        case .answer(let questionId, let answer):
            return .answerMissingMealQuestion(
                writeId: pending.writeId, questionId: questionId,
                answer: answer.map(SyncedMissingMealQuestion.Answer.init))
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] { [] }

    public func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection {
        .none
    }

    func answering(
        _ question: MissingMealQuestion, _ answer: MissingMealQuestion.Answer?,
        enqueuing write: PendingMissingMealQuestionWrite
    ) throws -> SyncBoxResult? {
        guard question.answer != answer else { return nil }
        return SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.missingMealQuestion(SyncedMissingMealQuestion(question, answer: answer))])
    }

    public func apply(
        _ changes: [SyncChange], to cache: any KeyedRecordCache<MissingMealQuestion, UUID>
    ) throws {
        for change in changes {
            if case .missingMealQuestion(let synced) = change,
                let question = MissingMealQuestion(synced)
            {
                try cache.upsert(question)
            }
        }
    }

    public func erase(_ cache: any KeyedRecordCache<MissingMealQuestion, UUID>) throws {
        try cache.removeAll()
    }
}

extension SyncedMissingMealQuestion {
    fileprivate init(_ question: MissingMealQuestion, answer: MissingMealQuestion.Answer?) {
        self.init(
            id: question.id, slot: SyncedMealSlot(question.slot),
            askedOn: question.askedDay.yearMonthDay, missingDayCount: question.missingDayCount,
            answer: answer.map(Answer.init))
    }
}

extension SyncedMissingMealQuestion.Answer {
    fileprivate init(_ answer: MissingMealQuestion.Answer) {
        self =
            switch answer {
            case .skipped: .skipped
            case .forgotten: .forgotten
            }
    }
}

extension MissingMealQuestion {
    fileprivate init?(_ question: SyncedMissingMealQuestion) {
        guard let askedDay = CalendarDay(yearMonthDay: question.askedOn) else { return nil }
        self.init(
            id: question.id, slot: MealSlot(question.slot), askedDay: askedDay,
            missingDayCount: question.missingDayCount,
            answer: question.answer.map(Answer.init))
    }
}

extension MissingMealQuestion.Answer {
    fileprivate init(_ answer: SyncedMissingMealQuestion.Answer) {
        self =
            switch answer {
            case .skipped: .skipped
            case .forgotten: .forgotten
            }
    }
}
