public import Foundation

/// 電波がなくても日付が変われば無料体験の残りと切れたことを描くため、端末で決める（`ios/AGENTS.md` の「端末で行うもの」）
public enum SubscriptionStanding: Hashable, Sendable {
    case testUser
    case freeTrial(lastDay: CalendarDay, remainingDays: Int)
    case subscribed(plan: SubscriptionStatus.Plan, periodEndsAt: Date, endsAt: Date)
    case expired

    public init(status: SubscriptionStatus, now: Date, timeZone: TimeZone) {
        switch status {
        case .testUser:
            self = .testUser
        case .regular(let freeTrial, let subscription):
            if case .subscribed(let plan, let periodEndsAt, _) = subscription,
                let endsAt = subscription.endsAt, now < endsAt
            {
                self = .subscribed(plan: plan, periodEndsAt: periodEndsAt, endsAt: endsAt)
                return
            }
            let today = CalendarDay(containing: now, in: timeZone)
            if case .available(let lastDay) = freeTrial, today <= lastDay {
                self = .freeTrial(lastDay: lastDay, remainingDays: today.distance(to: lastDay) + 1)
            } else {
                self = .expired
            }
        }
    }

    public var isExpired: Bool {
        switch self {
        case .expired: true
        case .testUser, .freeTrial, .subscribed: false
        }
    }
}
