public struct PaywallRequest: Equatable, Sendable, Identifiable {
    public let entry: ClientUsageEvent.PaywallEntry
    public let standing: SubscriptionStanding
    public let content: PaywallContent

    public var id: ClientUsageEvent.PaywallEntry { entry }

    public init?(
        entry: ClientUsageEvent.PaywallEntry, standing: SubscriptionStanding, today: CalendarDay
    ) {
        guard let content = PaywallContent(standing: standing, today: today) else { return nil }
        self.entry = entry
        self.standing = standing
        self.content = content
    }
}
