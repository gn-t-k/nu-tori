public struct SubscriptionProduct: Sendable, Equatable {
    public let id: String
    public let plan: SubscriptionStatus.Plan
    public let displayPrice: String

    public init(id: String, plan: SubscriptionStatus.Plan, displayPrice: String) {
        self.id = id
        self.plan = plan
        self.displayPrice = displayPrice
    }

    public static let ids: [String: SubscriptionStatus.Plan] = [
        "app.nu_tori.subscription.monthly": .monthly,
        "app.nu_tori.subscription.yearly": .yearly,
    ]
}
