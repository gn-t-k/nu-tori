import Foundation

struct MealEstimationStatusWireCoding: RecordKindWireCoding {
    let kind = Components.Schemas.RecordKindName.mealEstimationStatus

    var writes: (any RecordKindWriteWireCoding)? { nil }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.MealEstimationStatusPayload.self).syncedStatus)
                .map { .mealEstimationStatus($0) }
        case .deletion:
            UUID(uuidString: recordId).map { .mealEstimationStatusDeletion(mealId: $0) }
        case .absence: nil
        }
    }

    #if DEBUG
        func wire(of change: SyncChange) -> SyncChange.Wire? {
            if case .mealEstimationStatus(let status) = change {
                let (name, retry, retryableAt) = status.status.wireValues
                return .value(
                    id: status.mealId,
                    record: SyncChange.MealEstimationStatusPayload(
                        mealId: status.mealId.canonicalString, status: name, retry: retry,
                        retryableAt: retryableAt))
            }
            if case .mealEstimationStatusDeletion(let mealId) = change {
                return .deletion(id: mealId)
            }
            return nil
        }
    #endif
}

extension SyncChange {
    struct MealEstimationStatusPayload: Decodable {
        let mealId: String
        let status: String
        let retry: String?
        let retryableAt: Int?

        var syncedStatus: SyncedMealEstimationStatus? {
            guard let mealId = UUID(uuidString: mealId),
                let status = SyncedMealEstimationStatus.Status(
                    wireName: status, retry: retry,
                    retryableAt: retryableAt.map({ Date(millisecondsSince1970: $0) }))
            else {
                return nil
            }
            return SyncedMealEstimationStatus(mealId: mealId, status: status)
        }
    }
}

extension SyncedMealEstimationStatus.Status {
    fileprivate init?(wireName: String, retry: String?, retryableAt: Date?) {
        switch (wireName, retry) {
        case ("awaiting_photos", _): self = .awaitingPhotos
        case ("estimating", "retrying"): self = .retrying
        case ("estimating", _): self = .estimating
        case ("estimated", _): self = .estimated
        case ("no_dishes", _): self = .noDishes
        case ("deferred_to_next_day", _): self = .deferredToNextDay
        case ("awaiting_subscription", _): self = .awaitingSubscription
        case ("failed", "available"): self = .failedRetryable(notBefore: retryableAt)
        case ("failed", _): self = .failed
        // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
        default: return nil
        }
    }
}

#if DEBUG
    extension SyncedMealEstimationStatus.Status {
        fileprivate var wireValues: (status: String, retry: String?, retryableAt: Int?) {
            switch self {
            case .awaitingPhotos: ("awaiting_photos", nil, nil)
            case .estimating: ("estimating", nil, nil)
            case .retrying: ("estimating", "retrying", nil)
            case .estimated: ("estimated", nil, nil)
            case .noDishes: ("no_dishes", nil, nil)
            case .deferredToNextDay: ("deferred_to_next_day", nil, nil)
            case .awaitingSubscription: ("awaiting_subscription", nil, nil)
            case .failed: ("failed", nil, nil)
            case .failedRetryable(let notBefore):
                ("failed", "available", notBefore?.millisecondsSince1970)
            }
        }
    }

    extension SyncChange.MealEstimationStatusPayload: Encodable {}
#endif
