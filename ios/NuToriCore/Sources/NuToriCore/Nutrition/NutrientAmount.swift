public enum NutrientAmount: Hashable, Sendable {
    case unknown
    case exactly(Double)
    case atLeast(Double)

    public var value: Double? {
        switch self {
        case .unknown: nil
        case .exactly(let value), .atLeast(let value): value
        }
    }

    public var isLowerBound: Bool {
        switch self {
        case .atLeast: true
        case .unknown, .exactly: false
        }
    }
}
