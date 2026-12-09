#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: SubscriptionNoticeCard.Sample.allCases) { sample in
        SubscriptionNoticeCard(notice: sample.notice, openPaywall: {})
            .padding()
            .background(Color(.systemGroupedBackground))
    }

    extension SubscriptionNoticeCard {
        fileprivate enum Sample: CaseIterable {
            case freeTrialEndsSoon
            case freeTrialLastDay
            case freeTrialEnded
            case subscriptionEnded
            case noFreeTrial

            var notice: SubscriptionNotice {
                let today = CalendarDay.sampleToday
                return switch self {
                case .freeTrialEndsSoon:
                    SubscriptionNotice(
                        kind: .freeTrialEndsSoon, day: today)
                case .freeTrialLastDay:
                    SubscriptionNotice(kind: .freeTrialLastDay, day: today)
                case .freeTrialEnded:
                    SubscriptionNotice(kind: .freeTrialEnded, day: today)
                case .subscriptionEnded:
                    SubscriptionNotice(kind: .subscriptionEnded, day: today)
                case .noFreeTrial:
                    SubscriptionNotice(kind: .noFreeTrial, day: today)
                }
            }
        }
    }
#endif
