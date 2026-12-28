import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedMealEstimationStatus {
    @Attribute(.unique) var mealId: UUID
    var status: String
    var retryableAt: Date?

    init(_ record: MealEstimationStatusSyncing.Status) {
        mealId = record.mealId
        status = ""
        apply(record)
    }

    func apply(_ record: MealEstimationStatusSyncing.Status) {
        status = Self.stored(record.status)
        retryableAt =
            if case .failedRetryable(let notBefore) = record.status { notBefore } else { nil }
    }

    func estimationStatus() -> MealEstimationStatus? {
        switch status {
        case "awaiting_photos": .awaitingPhotos
        case "estimating": .estimating
        case "retrying": .retrying
        case "estimated": .estimated
        case "no_dishes": .noDishes
        case "deferred_to_next_day": .deferredToNextDay
        case "awaiting_subscription": .awaitingSubscription
        case "failed": .failed
        case "failed_retryable": .failedRetryable(notBefore: retryableAt)
        // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
        default: nil
        }
    }

    private static func stored(_ status: MealEstimationStatus) -> String {
        switch status {
        case .awaitingPhotos: "awaiting_photos"
        case .estimating: "estimating"
        case .retrying: "retrying"
        case .estimated: "estimated"
        case .noDishes: "no_dishes"
        case .deferredToNextDay: "deferred_to_next_day"
        case .awaitingSubscription: "awaiting_subscription"
        case .failed: "failed"
        case .failedRetryable: "failed_retryable"
        }
    }
}
