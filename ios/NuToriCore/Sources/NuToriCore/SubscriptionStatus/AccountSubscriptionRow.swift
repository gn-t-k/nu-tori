public import Foundation

public struct AccountSubscriptionRow: Equatable, Sendable {
    public let value: String
    public let opensPaywall: Bool

    public init(
        standing: SubscriptionStanding, autoRenewal: SubscriptionPurchases.AutoRenewal,
        timeZone: TimeZone
    ) {
        switch standing {
        case .testUser:
            value = "テストユーザー"
            opensPaywall = false
        case .freeTrial(_, let remainingDays):
            value = "無料体験 あと \(remainingDays) 日"
            opensPaywall = true
        case .subscribed(let plan, let periodEndsAt, let endsAt):
            switch autoRenewal {
            case .off:
                let endDay = CalendarDay(containing: endsAt, in: timeZone)
                value = "解約しました・\(GoalText.monthDay(endDay))まで使えます"
            case .on, .unknown:
                let renewalDay = CalendarDay(containing: periodEndsAt, in: timeZone)
                value = "\(plan.name)・\(GoalText.monthDay(renewalDay))に更新"
            }
            opensPaywall = true
        case .expired:
            value = "サブスクリプション切れ"
            opensPaywall = true
        }
    }
}

extension SubscriptionStatus.Plan {
    var name: String {
        switch self {
        case .monthly: "月額"
        case .yearly: "年額"
        }
    }
}
