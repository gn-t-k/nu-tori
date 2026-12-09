import NuToriCore

struct PaywallActions {
    let purchases: SubscriptionPurchases
    let capture: (ClientUsageEvent) async -> Void
    let storefront: PaywallStorefront
}
