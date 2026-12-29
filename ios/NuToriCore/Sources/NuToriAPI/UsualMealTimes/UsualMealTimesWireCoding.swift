import Foundation

struct UsualMealTimesWireCoding: RecordKindWireCoding {
    let kind = Components.Schemas.RecordKindName.usualMealTimes

    var writes: (any RecordKindWriteWireCoding)? { nil }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.UsualMealTimesPayload.self).syncedUsualMealTimes)
                .map { .usualMealTimes($0) }
        case .absence: .usualMealTimesAbsence
        case .deletion: nil
        }
    }

    #if DEBUG
        func wire(of change: SyncChange) -> SyncChange.Wire? {
            if case .usualMealTimes(let usualMealTimes) = change {
                return .init(
                    form: .value, recordId: kind.rawValue,
                    record: SyncChange.UsualMealTimesPayload(usualMealTimes))
            }
            if case .usualMealTimesAbsence = change {
                return .init(form: .absence, recordId: kind.rawValue, record: [String: String]())
            }
            return nil
        }
    #endif
}

extension SyncChange {
    struct UsualMealTimesPayload: Decodable {
        let times: [Time]

        struct Time: Decodable {
            let slot: String
            let minuteOfDay: Int
            let slotStartMinuteOfDay: Int
            let slotEndMinuteOfDay: Int
        }

        var syncedUsualMealTimes: SyncedUsualMealTimes? {
            let synced = times.compactMap { time in
                SyncedUsualMealTimes.Slot(rawValue: time.slot).map {
                    SyncedUsualMealTimes.Time(
                        slot: $0, minuteOfDay: time.minuteOfDay,
                        slotStartMinuteOfDay: time.slotStartMinuteOfDay,
                        slotEndMinuteOfDay: time.slotEndMinuteOfDay)
                }
            }
            return synced.count == times.count ? SyncedUsualMealTimes(times: synced) : nil
        }
    }
}

#if DEBUG
    extension SyncChange.UsualMealTimesPayload: Encodable {
        init(_ usualMealTimes: SyncedUsualMealTimes) {
            times = usualMealTimes.times.map {
                Time(
                    slot: $0.slot.rawValue, minuteOfDay: $0.minuteOfDay,
                    slotStartMinuteOfDay: $0.slotStartMinuteOfDay,
                    slotEndMinuteOfDay: $0.slotEndMinuteOfDay)
            }
        }
    }

    extension SyncChange.UsualMealTimesPayload.Time: Encodable {}
#endif
