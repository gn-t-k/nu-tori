import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedUsualWeighingTime {
    @Attribute(.unique) var singletonKey: String
    var usualWeighingTimeId: UUID
    var minuteOfDay: Int

    init(_ usualWeighingTime: UsualWeighingTime) {
        singletonKey = Self.onlyKey
        usualWeighingTimeId = UUID()
        minuteOfDay = 0
        apply(usualWeighingTime)
    }

    func apply(_ usualWeighingTime: UsualWeighingTime) {
        usualWeighingTimeId = usualWeighingTime.id
        minuteOfDay = usualWeighingTime.minuteOfDay
    }

    func usualWeighingTime() -> UsualWeighingTime {
        UsualWeighingTime(id: usualWeighingTimeId, minuteOfDay: minuteOfDay)
    }

    static let onlyKey = "usual-weighing-time"
}
