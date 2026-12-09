public enum TargetWeightLimitReason: Sendable, Equatable {
    case paceTooFast
    case dailyGuideBelowMinimum
    case notOnDirectionSide
    case unknown(String)

    var serverName: String {
        switch self {
        case .paceTooFast: "pace_too_fast"
        case .dailyGuideBelowMinimum: "daily_guide_below_minimum"
        case .notOnDirectionSide: "not_on_direction_side"
        case .unknown(let name): name
        }
    }

    init(serverName: String) {
        switch serverName {
        case "pace_too_fast": self = .paceTooFast
        case "daily_guide_below_minimum": self = .dailyGuideBelowMinimum
        case "not_on_direction_side": self = .notOnDirectionSide
        // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
        default: self = .unknown(serverName)
        }
    }
}
