#if DEBUG
    import Foundation
    import NuToriCore
    import SwiftUI
    import UIKit

    #Preview("状態ごと", arguments: SentTextBubbleView.Sample.allCases) { sample in
        SentTextBubbleView(
            bubble: sample.bubble, isUndelivered: sample.isUndelivered,
            regeneration: sample.regeneration,
            isMealUndelivered: { _ in sample.isMealUndelivered },
            openMeal: { _ in },
            repeatMeal: { sample.repeatMeal(of: $0) },
            amountQuestion: { _ in nil },
            loadPhoto: { _, photoId in UIImage.sampleMealPhoto(for: photoId) }
        )
        .padding()
        .background(Color(.systemGroupedBackground))
    }

    extension SentTextBubbleView {
        fileprivate enum Sample: CaseIterable {
            case undelivered
            case reading
            case replied
            case oneMeal
            case oneMealUndelivered
            case photoMeal
            case mealsAtDifferentTimes
            case failedRetriesExhausted
            case failedBadRequest
            case halted
            case resendRejected
            case haltedBySubscription
            case oneMealWhileSubscriptionExpired
            case photoConversation
            case photoConversationWithoutText
            case photoConversationUndelivered

            var bubble: SentTextBubble {
                switch self {
                case .undelivered, .replied:
                    SentTextBubble(
                        sentText: Self.sentText, meals: [], replyLine: nil, rejectedLine: nil)
                case .reading:
                    SentTextBubble(
                        sentText: Self.sentText, meals: [], replyLine: .reading, rejectedLine: nil)
                case .failedRetriesExhausted:
                    SentTextBubble(
                        sentText: Self.sentText, meals: [], replyLine: .failed(.retriesExhausted),
                        rejectedLine: nil)
                case .failedBadRequest:
                    SentTextBubble(
                        sentText: Self.sentText, meals: [], replyLine: .failed(.badRequest),
                        rejectedLine: nil)
                case .oneMeal, .oneMealUndelivered, .oneMealWhileSubscriptionExpired:
                    SentTextBubble(
                        sentText: Self.mealText, meals: [Self.lunch], replyLine: nil,
                        rejectedLine: nil)
                case .photoMeal:
                    SentTextBubble(
                        sentText: Self.captionText,
                        meals: [.sampleEstimated(.sampleCaptured(with: Self.captionText))],
                        replyLine: nil, rejectedLine: nil)
                case .mealsAtDifferentTimes:
                    SentTextBubble(
                        sentText: Self.mealText,
                        meals: [
                            MealCard(
                                meal: .sampleWritten(
                                    from: Self.mealText,
                                    eatenOn: CalendarDay.sampleToday.advanced(by: -1), at: 19, 0),
                                status: .estimating, recordedOnThisDevice: false),
                            .sampleEstimated(
                                .sampleWritten(
                                    from: Self.mealText, eatenOn: .sampleToday, at: 7, 30)),
                            Self.lunch,
                        ],
                        replyLine: nil, rejectedLine: nil)
                case .halted:
                    SentTextBubble(
                        sentText: Self.sentText, meals: [], replyLine: .halted(.dailyLimit),
                        rejectedLine: nil)
                case .haltedBySubscription:
                    SentTextBubble(
                        sentText: Self.sentText, meals: [],
                        replyLine: .halted(.subscriptionExpired), rejectedLine: nil)
                case .photoConversation, .photoConversationUndelivered:
                    SentTextBubble(
                        sentText: Self.photoQuestion("どれがいいかな？", photoCount: 1), meals: [],
                        replyLine: nil, rejectedLine: nil)
                case .photoConversationWithoutText:
                    SentTextBubble(
                        sentText: Self.photoQuestion("", photoCount: 3), meals: [],
                        replyLine: .reading, rejectedLine: nil)
                case .resendRejected:
                    SentTextBubble(
                        sentText: Self.sentText, meals: [], replyLine: .failed(.retriesExhausted),
                        rejectedLine: RejectedSentTextLine(
                            sentText: Self.sentText, subject: .resend))
                }
            }

            var regeneration: SentTextBubbleView.Regeneration {
                switch self {
                case .haltedBySubscription, .oneMealWhileSubscriptionExpired: .unavailable
                case .undelivered, .reading, .replied, .oneMeal, .oneMealUndelivered,
                    .photoMeal,
                    .mealsAtDifferentTimes, .failedRetriesExhausted, .failedBadRequest, .halted,
                    .resendRejected, .photoConversation, .photoConversationWithoutText,
                    .photoConversationUndelivered:
                    .available(resend: { _ in }, resendAsConversation: {}, recordAsMeal: {})
                }
            }

            func repeatMeal(of card: MealCard) -> (() -> Void)? {
                guard self != .oneMealWhileSubscriptionExpired, MealRepeat(of: card) != nil else {
                    return nil
                }
                return {}
            }

            var isUndelivered: Bool {
                self == .undelivered || self == .photoConversationUndelivered
            }

            var isMealUndelivered: Bool {
                self == .oneMealUndelivered
            }

            private static func photoQuestion(_ body: String, photoCount: Int) -> SentText {
                SentText(
                    id: UUID(), body: body, sentAt: sentText.sentAt, timeZone: sentText.timeZone,
                    photoIds: (0..<photoCount).map { _ in UUID() })
            }

            private static let captionText = SentText.sample(
                "ご飯は大盛り。味噌汁は半分残した", on: .sampleToday, at: 12, 1)

            private static let mealText = SentText.sample(
                "昨日の夜はカレー、朝はパン、昼はうどん", on: .sampleToday, at: 12, 0)

            private static let lunch = MealCard.sampleEstimated(
                .sampleWritten(from: mealText, eatenOn: .sampleToday, at: 12, 0))

            private static let sentText = SentText(
                id: UUID(), body: "次の食事のアドバイスをください。",
                sentAt: Meal.sample(on: .sampleToday, at: 12, 10).sentAt,
                timeZone: TimeZone(identifier: "Asia/Tokyo")!)
        }
    }
#endif
