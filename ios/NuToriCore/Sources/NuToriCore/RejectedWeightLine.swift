public struct RejectedWeightLine: Hashable, Sendable {
    public let record: WeightRecord
    public let serverHasValue: Bool

    public init(record: WeightRecord, serverHasValue: Bool) {
        self.record = record
        self.serverHasValue = serverHasValue
    }

    public var placement: Placement {
        serverHasValue ? .belowRecord : .insteadOfRecord
    }

    public var text: String {
        let kilograms = WeightAmountText.kilograms(record.kilograms)
        if serverHasValue {
            return "\(kilograms) に直せませんでした。"
        }
        let clock = WeightAmountText.clock(record.clockTime)
        return "\(clock) の体重 \(kilograms) は、記録できませんでした。"
    }

    public enum Placement: Equatable, Sendable {
        case insteadOfRecord
        case belowRecord
    }
}
