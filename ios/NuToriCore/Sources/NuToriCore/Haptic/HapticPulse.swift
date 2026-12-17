public struct HapticPulse: Equatable, Sendable {
    public private(set) var moment: HapticMoment?

    public init() {}

    public mutating func fire(_ moment: HapticMoment) {
        self.moment = moment
        count += 1
    }

    private var count = 0
}
