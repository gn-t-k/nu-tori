import Foundation

struct AiUtteranceWireCoding: RecordKindWriteWireCoding {
    let kind = Components.Schemas.RecordKindName.aiUtterance

    var writes: (any RecordKindWriteWireCoding)? { self }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.AiUtterancePayload.self).syncedAiUtterance)
                .map { .aiUtterance($0) }
        case .deletion, .absence: nil
        }
    }

    func wire(of write: SyncWrite) -> SyncWrite.Wire? {
        guard case .undoMealCorrections(let writeId, let aiUtteranceId) = write else { return nil }
        return .init(
            recordId: aiUtteranceId,
            body: .undoMealCorrections(
                .init(
                    id: writeId.canonicalString, _type: .undoMealCorrections,
                    aiUtteranceId: aiUtteranceId.canonicalString)))
    }

    #if DEBUG
        func sentWrite(_ wire: Components.Schemas.SyncWrite) throws -> SyncWrite? {
            guard case .undoMealCorrections(let write) = wire else { return nil }
            return .undoMealCorrections(
                writeId: try uuid(write.id), aiUtteranceId: try uuid(write.aiUtteranceId))
        }

        func wire(of change: SyncChange) -> SyncChange.Wire? {
            guard case .aiUtterance(let utterance) = change else { return nil }
            return .value(
                id: utterance.id,
                record: SyncChange.AiUtterancePayload(
                    id: utterance.id.canonicalString, body: utterance.body,
                    sentTextId: utterance.sentTextId.canonicalString,
                    mealIds: utterance.mealIds.map(\.canonicalString),
                    mealCorrections: utterance.mealCorrections.map(MealCorrectionPayload.init),
                    mealCorrectionsUndo: utterance.mealCorrectionsUndo.rawValue))
        }
    #endif
}

extension SyncChange {
    struct AiUtterancePayload: Decodable {
        let id: String
        let body: String
        let sentTextId: String
        let mealIds: [String]
        let mealCorrections: [MealCorrectionPayload]?
        let mealCorrectionsUndo: String?

        var syncedAiUtterance: SyncedAiUtterance? {
            guard let id = UUID(uuidString: id), let sentTextId = UUID(uuidString: sentTextId)
            else {
                return nil
            }
            let mealUUIDs = mealIds.compactMap(UUID.init(uuidString:))
            guard mealUUIDs.count == mealIds.count else { return nil }
            return SyncedAiUtterance(
                id: id, body: body, sentTextId: sentTextId, mealIds: mealUUIDs,
                mealCorrections: (mealCorrections ?? []).compactMap(\.correction),
                mealCorrectionsUndo: MealCorrectionsUndo(serverName: mealCorrectionsUndo))
        }
    }
}

#if DEBUG
    extension SyncChange.AiUtterancePayload: Encodable {}
#endif
