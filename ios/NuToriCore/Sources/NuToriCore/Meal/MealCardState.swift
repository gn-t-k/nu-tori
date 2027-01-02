public import Foundation

public enum MealCardState: Hashable, Sendable {
    case notSent
    case awaitingPhotos
    case estimating
    case retrying
    case estimated
    case noDishes
    case deferredToNextDay
    case awaitingSubscription
    case failed
    case failedRetryable(notBefore: Date?)

    init(status: MealEstimationStatus?, recordedOnThisDevice: Bool) {
        switch status {
        case nil, .awaitingPhotos:
            self = recordedOnThisDevice ? .notSent : .awaitingPhotos
        case .estimating: self = .estimating
        case .retrying: self = .retrying
        case .estimated: self = .estimated
        case .noDishes: self = .noDishes
        case .deferredToNextDay: self = .deferredToNextDay
        case .awaitingSubscription: self = .awaitingSubscription
        case .failed: self = .failed
        case .failedRetryable(let notBefore): self = .failedRetryable(notBefore: notBefore)
        }
    }
}

extension MealCardState {
    public var awaitsPhotoEstimation: Bool {
        switch self {
        case .notSent, .awaitingPhotos, .estimating, .retrying, .deferredToNextDay,
            .awaitingSubscription:
            true
        case .estimated, .noDishes, .failed, .failedRetryable: false
        }
    }

    var isSettled: Bool {
        switch self {
        case .estimated, .noDishes: true
        case .notSent, .awaitingPhotos, .estimating, .retrying, .deferredToNextDay,
            .awaitingSubscription, .failed, .failedRetryable:
            false
        }
    }

    public var isAwaitingEstimateNow: Bool {
        switch self {
        case .notSent, .awaitingPhotos, .estimating, .retrying: true
        case .estimated, .noDishes, .deferredToNextDay, .awaitingSubscription, .failed,
            .failedRetryable:
            false
        }
    }

    public var statusLine: String? {
        switch self {
        case .notSent, .awaitingPhotos, .estimated: nil
        case .estimating: "推定しています…"
        case .retrying: "推定し直しています…"
        case .noDishes: "写真に料理が見つかりませんでした"
        case .deferredToNextDay: "今日はもう推定できないため、明日推定します"
        case .awaitingSubscription: "サブスクリプションを始めると推定します"
        case .failed, .failedRetryable: "推定できませんでした"
        }
    }
}
