public import Foundation

public enum SyncedSubscriptionStatus: Sendable, Equatable {
    case testUser
    case regular(freeTrial: FreeTrial, subscription: Subscription)

    public enum FreeTrial: Sendable, Equatable {
        case available(lastDay: String)
        case usedByEarlierAccount
    }

    public enum Subscription: Sendable, Equatable {
        case none
        case subscribed(plan: Plan, periodEndsAt: Date, billingGrace: BillingGrace)
    }

    public enum Plan: String, Sendable, Equatable {
        case monthly
        case yearly
    }

    public enum BillingGrace: Sendable, Equatable {
        case none
        case granted(endsAt: Date)
    }
}
