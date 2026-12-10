import NuToriCore

extension QuantitySource {
    nonisolated init?(stored: String) {
        switch stored {
        case "estimated": self = .estimated
        case "corrected": self = .corrected
        // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
        default: return nil
        }
    }

    nonisolated var stored: String {
        switch self {
        case .estimated: "estimated"
        case .corrected: "corrected"
        }
    }
}
