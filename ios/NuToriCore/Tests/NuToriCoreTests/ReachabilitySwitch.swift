final class ReachabilitySwitch: @unchecked Sendable {
    var isReachable: Bool

    init(isReachable: Bool) {
        self.isReachable = isReachable
    }
}
