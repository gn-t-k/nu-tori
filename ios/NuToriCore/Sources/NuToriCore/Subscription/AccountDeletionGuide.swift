public import Foundation

/// アカウントを削除しても Apple の請求が続くので、確かめの前に解約の道を示す
public struct AccountDeletionGuide: Sendable, Equatable {
    public let plan: SubscriptionStatus.Plan
    public let renewsOn: CalendarDay
    public let usableThrough: CalendarDay
    public let displayPrice: String?
    public let renewal: Renewal

    public init(
        plan: SubscriptionStatus.Plan, renewsOn: CalendarDay, usableThrough: CalendarDay,
        displayPrice: String?, renewal: Renewal
    ) {
        self.plan = plan
        self.renewsOn = renewsOn
        self.usableThrough = usableThrough
        self.displayPrice = displayPrice
        self.renewal = renewal
    }

    public var subscriptionText: String { "\(plan.name)・自動更新" }

    public var nextBillingText: String {
        let day = GoalText.monthDay(renewsOn)
        guard let displayPrice else { return day }
        return "\(day)に \(displayPrice)"
    }

    public var usableIfCancelledText: String { "\(GoalText.monthDay(renewsOn))まで" }

    public var usableThroughText: String { "\(GoalText.monthDay(usableThrough))まで" }

    public static func prepare(
        status: SubscriptionStatus?, now: Date, timeZone: TimeZone,
        purchases: SubscriptionPurchases
    ) async -> AccountDeletionGuide? {
        guard let status,
            case .subscribed(let plan, let periodEndsAt, let endsAt) = SubscriptionStanding(
                status: status, now: now, timeZone: timeZone)
        else { return nil }
        guard await purchases.autoRenewal() == .on else { return nil }
        let products = (try? await purchases.products()) ?? []
        return AccountDeletionGuide(
            plan: plan,
            renewsOn: CalendarDay(containing: periodEndsAt, in: timeZone),
            usableThrough: CalendarDay(containing: endsAt, in: timeZone),
            displayPrice: products.first { $0.plan == plan }?.displayPrice,
            renewal: .autoRenewing)
    }

    public func rereadingRenewal(purchases: SubscriptionPurchases) async -> AccountDeletionGuide {
        let renewal: Renewal
        switch await purchases.autoRenewal() {
        case .on: renewal = .autoRenewing
        case .off: renewal = .cancelled
        case .unknown: return self
        }
        return AccountDeletionGuide(
            plan: plan, renewsOn: renewsOn, usableThrough: usableThrough,
            displayPrice: displayPrice, renewal: renewal)
    }

    public enum Renewal: Sendable, Equatable {
        case autoRenewing
        case cancelled
    }
}
