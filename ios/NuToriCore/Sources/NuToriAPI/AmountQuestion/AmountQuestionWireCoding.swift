import Foundation

struct AmountQuestionWireCoding: RecordKindWriteWireCoding {
    let kind = Components.Schemas.RecordKindName.amountQuestion

    var writes: (any RecordKindWriteWireCoding)? { self }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.AmountQuestionPayload.self).syncedAmountQuestion)
                .map { .amountQuestion($0) }
        case .deletion:
            UUID(uuidString: recordId).map { .amountQuestionDeletion(mealId: $0) }
        case .absence: nil
        }
    }

    func wire(of write: SyncWrite) -> SyncWrite.Wire? {
        guard case .answerAmountQuestion(let writeId, let mealId, let grams) = write else {
            return nil
        }
        return .init(
            recordId: mealId,
            body: .answerAmountQuestion(
                .init(
                    id: writeId.canonicalString, _type: .answerAmountQuestion,
                    mealId: mealId.canonicalString, grams: grams)))
    }

    #if DEBUG
        func sentWrite(_ wire: Components.Schemas.SyncWrite) throws -> SyncWrite? {
            guard case .answerAmountQuestion(let write) = wire else { return nil }
            return .answerAmountQuestion(
                writeId: try uuid(write.id), mealId: try uuid(write.mealId), grams: write.grams)
        }

        func wire(of change: SyncChange) -> SyncChange.Wire? {
            if case .amountQuestion(let question) = change {
                return .value(
                    id: question.mealId,
                    record: SyncChange.AmountQuestionPayload(
                        mealId: question.mealId.canonicalString,
                        ingredientId: question.ingredientId.canonicalString,
                        subject: question.subject, estimatedGrams: question.estimatedGrams,
                        choices: question.choices.map { .init(label: $0.label, grams: $0.grams) },
                        answeredGrams: question.answer?.grams,
                        rememberedNoteId: question.answer?.rememberedNoteId?.canonicalString))
            }
            if case .amountQuestionDeletion(let mealId) = change {
                return .deletion(id: mealId)
            }
            return nil
        }
    #endif
}

extension SyncChange {
    struct AmountQuestionPayload: Decodable {
        let mealId: String
        let ingredientId: String
        let subject: String
        let estimatedGrams: Double
        let choices: [Choice]
        let answeredGrams: Double?
        let rememberedNoteId: String?

        struct Choice: Decodable {
            let label: String
            let grams: Double
        }

        var syncedAmountQuestion: SyncedAmountQuestion? {
            guard let mealId = UUID(uuidString: mealId),
                let ingredientId = UUID(uuidString: ingredientId)
            else { return nil }
            return SyncedAmountQuestion(
                mealId: mealId, ingredientId: ingredientId, subject: subject,
                estimatedGrams: estimatedGrams,
                choices: choices.map { .init(label: $0.label, grams: $0.grams) },
                answer: answeredGrams.map {
                    .init(
                        grams: $0,
                        rememberedNoteId: rememberedNoteId.flatMap(UUID.init(uuidString:)))
                })
        }
    }
}

#if DEBUG
    extension SyncChange.AmountQuestionPayload: Encodable {}
    extension SyncChange.AmountQuestionPayload.Choice: Encodable {}
#endif
