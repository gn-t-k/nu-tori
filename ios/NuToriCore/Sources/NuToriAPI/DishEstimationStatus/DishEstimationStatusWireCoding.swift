import Foundation

struct DishEstimationStatusWireCoding: RecordKindWireCoding {
    let kind = Components.Schemas.RecordKindName.dishEstimationStatus

    var writes: (any RecordKindWriteWireCoding)? { nil }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.DishEstimationStatusPayload.self).syncedStatus)
                .map { .dishEstimationStatus($0) }
        case .deletion:
            UUID(uuidString: recordId).map { .dishEstimationStatusDeletion(dishId: $0) }
        case .absence: nil
        }
    }

    #if DEBUG
        func wire(of change: SyncChange) -> SyncChange.Wire? {
            if case .dishEstimationStatus(let status) = change {
                return .value(
                    id: status.dishId,
                    record: SyncChange.DishEstimationStatusPayload(
                        dishId: status.dishId.canonicalString, status: status.status.rawValue,
                        ingredientAddition: status.ingredientAddition.map {
                            .init(name: $0.name, failed: $0.failed)
                        }))
            }
            if case .dishEstimationStatusDeletion(let dishId) = change {
                return .deletion(id: dishId)
            }
            return nil
        }
    #endif
}

extension SyncChange {
    struct DishEstimationStatusPayload: Decodable {
        let dishId: String
        let status: String
        let ingredientAddition: IngredientAdditionPayload?

        struct IngredientAdditionPayload: Decodable {
            let name: String
            let failed: Bool
        }

        var syncedStatus: SyncedDishEstimationStatus? {
            guard let dishId = UUID(uuidString: dishId),
                let status = SyncedDishEstimationStatus.Status(rawValue: status)
            else {
                return nil
            }
            return SyncedDishEstimationStatus(
                dishId: dishId, status: status,
                ingredientAddition: ingredientAddition.map {
                    .init(name: $0.name, failed: $0.failed)
                })
        }
    }
}

#if DEBUG
    extension SyncChange.DishEstimationStatusPayload: Encodable {}
    extension SyncChange.DishEstimationStatusPayload.IngredientAdditionPayload: Encodable {}
#endif
