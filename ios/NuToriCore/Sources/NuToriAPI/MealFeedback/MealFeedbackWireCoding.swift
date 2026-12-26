import Foundation

struct MealFeedbackWireCoding: RecordKindWireCoding {
    let kind = Components.Schemas.RecordKindName.mealFeedback

    var writes: (any RecordKindWriteWireCoding)? { nil }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.MealFeedbackPayload.self).syncedMealFeedback)
                .map { .mealFeedback($0) }
        case .deletion:
            UUID(uuidString: recordId).map { .mealFeedbackDeletion(mealId: $0) }
        case .absence: nil
        }
    }

    #if DEBUG
        func wire(of change: SyncChange) -> SyncChange.Wire? {
            if case .mealFeedback(let feedback) = change {
                return .value(
                    id: feedback.mealId,
                    record: SyncChange.MealFeedbackPayload(
                        mealId: feedback.mealId.canonicalString, body: feedback.body,
                        asksSetting: feedback.asksSetting))
            }
            if case .mealFeedbackDeletion(let mealId) = change {
                return .deletion(id: mealId)
            }
            return nil
        }
    #endif
}

extension SyncChange {
    struct MealFeedbackPayload: Decodable {
        let mealId: String
        let body: String
        let asksSetting: Bool

        var syncedMealFeedback: SyncedMealFeedback? {
            UUID(uuidString: mealId).map {
                SyncedMealFeedback(mealId: $0, body: body, asksSetting: asksSetting)
            }
        }
    }
}

#if DEBUG
    extension SyncChange.MealFeedbackPayload: Encodable {}
#endif
