import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedDishEstimationStatus {
    @Attribute(.unique) var dishId: UUID
    var status: String

    init(_ record: DishEstimationStatusSyncing.Status) {
        dishId = record.dishId
        status = ""
        apply(record)
    }

    func apply(_ record: DishEstimationStatusSyncing.Status) {
        status = Self.stored(record.status)
    }

    func estimationStatus() -> DishEstimationStatus? {
        switch status {
        case "estimating": .estimating
        case "deferred_to_next_day": .deferredToNextDay
        case "awaiting_subscription": .awaitingSubscription
        case "estimated": .estimated
        case "no_dishes": .noDishes
        case "failed": .failed
        // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
        default: nil
        }
    }

    private static func stored(_ status: DishEstimationStatus) -> String {
        switch status {
        case .estimating: "estimating"
        case .deferredToNextDay: "deferred_to_next_day"
        case .awaitingSubscription: "awaiting_subscription"
        case .estimated: "estimated"
        case .noDishes: "no_dishes"
        case .failed: "failed"
        }
    }
}
