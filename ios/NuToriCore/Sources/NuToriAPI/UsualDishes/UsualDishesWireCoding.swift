import Foundation

struct UsualDishesWireCoding: RecordKindWireCoding {
    let kind = Components.Schemas.RecordKindName.usualDishes

    var writes: (any RecordKindWriteWireCoding)? { nil }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.UsualDishesPayload.self).syncedUsualDishes)
                .map { .usualDishes($0) }
        case .absence: .usualDishesAbsence
        case .deletion: nil
        }
    }

    #if DEBUG
        func wire(of change: SyncChange) -> SyncChange.Wire? {
            if case .usualDishes(let usualDishes) = change {
                return .init(
                    form: .value, recordId: kind.rawValue,
                    record: SyncChange.UsualDishesPayload(
                        dishIds: usualDishes.dishIds.map(\.canonicalString)))
            }
            if case .usualDishesAbsence = change {
                return .init(form: .absence, recordId: kind.rawValue, record: [String: String]())
            }
            return nil
        }
    #endif
}

extension SyncChange {
    struct UsualDishesPayload: Decodable {
        let dishIds: [String]

        // 読めない ID が1つでもあれば、並びの順が崩れるので記録ごと読み飛ばす
        var syncedUsualDishes: SyncedUsualDishes? {
            let ids = dishIds.compactMap(UUID.init(uuidString:))
            return ids.count == dishIds.count ? SyncedUsualDishes(dishIds: ids) : nil
        }
    }
}

#if DEBUG
    extension SyncChange.UsualDishesPayload: Encodable {}
#endif
