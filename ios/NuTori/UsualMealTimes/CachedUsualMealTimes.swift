import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedUsualMealTimes {
    @Attribute(.unique) var singletonKey: String
    private var storedTimes: [StoredTime]

    init(_ usualMealTimes: UsualMealTimes) {
        singletonKey = Self.onlyKey
        storedTimes = []
        apply(usualMealTimes)
    }

    func apply(_ usualMealTimes: UsualMealTimes) {
        storedTimes = usualMealTimes.times.map(StoredTime.init)
    }

    func usualMealTimes() -> UsualMealTimes {
        UsualMealTimes(times: storedTimes.compactMap { $0.time() })
    }

    static let onlyKey = "usual-meal-times"

    nonisolated struct StoredTime: Codable {
        let slot: String
        let minuteOfDay: Int
        let slotStartMinuteOfDay: Int
        let slotEndMinuteOfDay: Int

        init(_ time: UsualMealTime) {
            slot = time.slot.rawValue
            minuteOfDay = time.minuteOfDay
            slotStartMinuteOfDay = time.slotMinutes.lowerBound
            slotEndMinuteOfDay = time.slotMinutes.upperBound
        }

        func time() -> UsualMealTime? {
            MealSlot(rawValue: slot).map {
                UsualMealTime(
                    slot: $0, minuteOfDay: minuteOfDay,
                    slotMinutes: slotStartMinuteOfDay..<slotEndMinuteOfDay)
            }
        }
    }
}
