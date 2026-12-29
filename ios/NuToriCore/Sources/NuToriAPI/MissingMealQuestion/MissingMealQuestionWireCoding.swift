import Foundation

struct MissingMealQuestionWireCoding: RecordKindWriteWireCoding {
    let kind = Components.Schemas.RecordKindName.missingMealQuestion

    var writes: (any RecordKindWriteWireCoding)? { self }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.MissingMealQuestionPayload.self)
                .syncedMissingMealQuestion)
                .map { .missingMealQuestion($0) }
        case .deletion, .absence: nil
        }
    }

    func wire(of write: SyncWrite) -> SyncWrite.Wire? {
        guard case .answerMissingMealQuestion(let writeId, let questionId, let answer) = write
        else { return nil }
        return .init(
            recordId: questionId,
            body: .answerMissingMealQuestion(
                .init(
                    id: writeId.canonicalString, _type: .answerMissingMealQuestion,
                    questionId: questionId.canonicalString,
                    answer: answer.map {
                        switch $0 {
                        case .skipped: .skipped
                        case .forgotten: .forgotten
                        }
                    })))
    }

    #if DEBUG
        func sentWrite(_ wire: Components.Schemas.SyncWrite) throws -> SyncWrite? {
            guard case .answerMissingMealQuestion(let write) = wire else { return nil }
            return .answerMissingMealQuestion(
                writeId: try uuid(write.id), questionId: try uuid(write.questionId),
                answer: write.answer.map {
                    switch $0 {
                    case .skipped: .skipped
                    case .forgotten: .forgotten
                    }
                })
        }

        func wire(of change: SyncChange) -> SyncChange.Wire? {
            guard case .missingMealQuestion(let question) = change else { return nil }
            return .value(
                id: question.id,
                record: SyncChange.MissingMealQuestionPayload(
                    id: question.id.canonicalString, slot: question.slot.rawValue,
                    askedOn: question.askedOn, missingDayCount: question.missingDayCount,
                    answer: question.answer?.rawValue))
        }
    #endif
}

extension SyncChange {
    struct MissingMealQuestionPayload: Decodable {
        let id: String
        let slot: String
        let askedOn: String
        let missingDayCount: Int
        let answer: String?

        var syncedMissingMealQuestion: SyncedMissingMealQuestion? {
            guard let id = UUID(uuidString: id), let slot = SyncedMealSlot(rawValue: slot) else {
                return nil
            }
            return SyncedMissingMealQuestion(
                id: id, slot: slot, askedOn: askedOn, missingDayCount: missingDayCount,
                answer: answer.flatMap(SyncedMissingMealQuestion.Answer.init(rawValue:)))
        }
    }
}

#if DEBUG
    extension SyncChange.MissingMealQuestionPayload: Encodable {}
#endif
