public enum MealCardState: Hashable, Sendable {
    case notSent
    case awaitingPhotos
    case estimating
    case estimated
    case noDishes
    case deferredToNextDay
    case awaitingSubscription
    case failed

    init(status: MealEstimationStatus?, recordedOnThisDevice: Bool) {
        switch status {
        case nil, .awaitingPhotos:
            self = recordedOnThisDevice ? .notSent : .awaitingPhotos
        case .estimating: self = .estimating
        case .estimated: self = .estimated
        case .noDishes: self = .noDishes
        case .deferredToNextDay: self = .deferredToNextDay
        case .awaitingSubscription: self = .awaitingSubscription
        case .failed: self = .failed
        }
    }
}

extension MealCardState {
    public var awaitsPhotoEstimation: Bool {
        switch self {
        case .notSent, .awaitingPhotos, .estimating, .deferredToNextDay, .awaitingSubscription:
            true
        case .estimated, .noDishes, .failed: false
        }
    }

    public var isAwaitingEstimateNow: Bool {
        switch self {
        case .notSent, .awaitingPhotos, .estimating: true
        case .estimated, .noDishes, .deferredToNextDay, .awaitingSubscription, .failed: false
        }
    }

    public var statusLine: String? {
        switch self {
        case .notSent, .awaitingPhotos, .estimated: nil
        case .estimating: "推定しています…"
        case .noDishes: "写真に料理が見つかりませんでした"
        case .deferredToNextDay: "今日はもう推定できないため、明日推定します"
        case .awaitingSubscription: "サブスクリプションを始めると推定します"
        case .failed: "推定できませんでした"
        }
    }
}
