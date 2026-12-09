import Foundation
import NuToriCore
import SwiftData

/// SwiftData の列は値を持つ enum を持てないので、分かれる形を省略できる列で平らに持つ
@Model
nonisolated final class CachedSubscriptionStatus {
    @Attribute(.unique) var singletonKey: String
    var isTestUser: Bool
    var freeTrialLastDay: String?
    var plan: String?
    var periodEndsAt: Date?
    var billingGraceEndsAt: Date?

    init(_ status: SubscriptionStatus) {
        singletonKey = Self.onlyKey
        isTestUser = false
        apply(status)
    }

    func apply(_ status: SubscriptionStatus) {
        switch status {
        case .testUser:
            isTestUser = true
            freeTrialLastDay = nil
            plan = nil
            periodEndsAt = nil
            billingGraceEndsAt = nil
        case .regular(let freeTrial, let subscription):
            isTestUser = false
            freeTrialLastDay =
                switch freeTrial {
                case .available(let lastDay): lastDay.yearMonthDay
                case .usedByEarlierAccount: nil
                }
            switch subscription {
            case .none:
                plan = nil
                periodEndsAt = nil
                billingGraceEndsAt = nil
            case .subscribed(let subscribedPlan, let endsAt, let billingGrace):
                plan = subscribedPlan.rawValue
                periodEndsAt = endsAt
                billingGraceEndsAt =
                    switch billingGrace {
                    case .none: nil
                    case .granted(let graceEndsAt): graceEndsAt
                    }
            }
        }
    }

    func subscriptionStatus() -> SubscriptionStatus? {
        if isTestUser { return .testUser }
        let freeTrial: SubscriptionStatus.FreeTrial
        if let freeTrialLastDay {
            guard let lastDay = CalendarDay(yearMonthDay: freeTrialLastDay) else { return nil }
            freeTrial = .available(lastDay: lastDay)
        } else {
            freeTrial = .usedByEarlierAccount
        }
        guard let plan else {
            return .regular(freeTrial: freeTrial, subscription: .none)
        }
        guard let subscribedPlan = SubscriptionStatus.Plan(rawValue: plan), let periodEndsAt
        else { return nil }
        return .regular(
            freeTrial: freeTrial,
            subscription: .subscribed(
                plan: subscribedPlan, periodEndsAt: periodEndsAt,
                billingGrace: billingGraceEndsAt.map { .granted(endsAt: $0) } ?? .none))
    }

    static let onlyKey = "subscription-status"
}
