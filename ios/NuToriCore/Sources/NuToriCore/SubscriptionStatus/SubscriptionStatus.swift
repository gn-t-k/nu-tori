public import Foundation

public enum SubscriptionStatus: Hashable, Sendable {
    case testUser
    case regular(freeTrial: FreeTrial, subscription: Subscription)

    public enum FreeTrial: Hashable, Sendable {
        case available(lastDay: CalendarDay)
        case usedByEarlierAccount
    }

    public enum Subscription: Hashable, Sendable {
        case none
        case subscribed(plan: Plan, periodEndsAt: Date, billingGrace: BillingGrace)
    }

    public enum Plan: String, Hashable, Sendable {
        case monthly
        case yearly
    }

    public enum BillingGrace: Hashable, Sendable {
        case none
        case granted(endsAt: Date)
    }
}

extension SubscriptionStatus.Subscription {
    public var endsAt: Date? {
        switch self {
        case .none: nil
        case .subscribed(_, let periodEndsAt, .none): periodEndsAt
        case .subscribed(_, _, .granted(let endsAt)): endsAt
        }
    }
}
