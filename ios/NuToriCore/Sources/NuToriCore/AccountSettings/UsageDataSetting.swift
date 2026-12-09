public struct UsageDataSetting: Sendable, Equatable {
    public let sendsUsageData: Bool
    public let hasCompletedInitialPull: Bool

    public init(accountSettings: AccountSettings?, hasCompletedInitialPull: Bool) {
        sendsUsageData = Self.sendsUsageData(accountSettings)
        self.hasCompletedInitialPull = hasCompletedInitialPull
    }

    public static func sendsUsageData(_ accountSettings: AccountSettings?) -> Bool {
        accountSettings?.sendsUsageData ?? true
    }

    public var canStartPostHog: Bool {
        sendsUsageData && hasCompletedInitialPull
    }
}
