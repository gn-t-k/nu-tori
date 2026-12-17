#if DEBUG
    import Foundation
    import NuToriCore
    import SwiftUI

    // 商品は StoreKit の設定ファイルが無いと出ず、自前の宣伝の部分とまとめだけを描く
    #Preview("状態ごと", arguments: PaywallScreen.Sample.allCases) { sample in
        PaywallScreen(
            content: sample.content,
            storefront: .storeKit,
            purchaseToken: sample.purchaseToken,
            message: sample.message,
            purchaseCompleted: { _ in },
            purchaseFailed: {},
            restore: {},
            onClose: {}
        )
    }

    extension PaywallScreen {
        fileprivate enum Sample: CaseIterable {
            case freeTrial
            case expired
            case subscribed
            case requestingToken
            case tokenUnreachable
            case ownedByOtherAccount
            case restoreFailed

            var content: PaywallContent {
                let tokyo = TimeZone(identifier: "Asia/Tokyo")!
                let periodEndsAt = CalendarDay.sampleToday.advanced(by: 30).noon(in: tokyo)
                let standing: SubscriptionStanding =
                    switch self {
                    case .freeTrial, .requestingToken:
                        .freeTrial(
                            lastDay: CalendarDay.sampleToday.advanced(by: 9), remainingDays: 10)
                    case .expired, .tokenUnreachable, .ownedByOtherAccount, .restoreFailed:
                        .expired
                    case .subscribed:
                        .subscribed(
                            plan: .monthly, periodEndsAt: periodEndsAt, endsAt: periodEndsAt)
                    }
                return PaywallContent(standing: standing, today: .sampleToday)!
            }

            var purchaseToken: PaywallSession.PurchaseToken {
                switch self {
                case .freeTrial, .expired, .subscribed, .ownedByOtherAccount, .restoreFailed:
                    .issued(UUID())
                case .requestingToken: .requesting
                case .tokenUnreachable: .unavailable
                }
            }

            var message: String? {
                switch self {
                case .freeTrial, .expired, .subscribed, .requestingToken: nil
                case .tokenUnreachable:
                    "インターネットにつながらないため、今は始められません。つながるところで、もう一度開いてください。"
                case .ownedByOtherAccount: "このサブスクリプションは、ほかの nu-tori のアカウントで使っています"
                case .restoreFailed: "復元できませんでした。時間をおいて、もう一度押してください。"
                }
            }
        }
    }
#endif
