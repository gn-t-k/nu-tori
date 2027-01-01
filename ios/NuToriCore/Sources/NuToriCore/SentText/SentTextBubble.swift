public import Foundation

public struct SentTextBubble: Hashable, Sendable {
    public let sentText: SentText
    public let meals: [MealCard]
    public let replyLine: ReplyLine?
    public let rejectedLine: RejectedSentTextLine?

    public init(
        sentText: SentText, meals: [MealCard], replyLine: ReplyLine?,
        rejectedLine: RejectedSentTextLine?
    ) {
        self.sentText = sentText
        self.meals = meals
        self.replyLine = replyLine
        self.rejectedLine = rejectedLine
    }

    public var offersConversationResend: Bool {
        !meals.contains { $0.meal.entry.isPhoto }
    }

    public var unrecordedPhotoIds: [UUID] {
        let recorded = Set(meals.flatMap(\.meal.photoIds))
        return sentText.photoIds.filter { !recorded.contains($0) }
    }

    public var photos: MealCard.Photos {
        MealCard.Photos(photoIds: unrecordedPhotoIds)
    }

    public var offersMealRecording: Bool {
        !unrecordedPhotoIds.isEmpty
    }

    public enum ReplyLine: Hashable, Sendable {
        case reading
        case halted(SentTextStatus.HaltReason)
        case failed(SentTextStatus.FailureReason)

        public var text: String {
            switch self {
            case .reading: "読んでいます…"
            case .halted(.dailyLimit): "今日はもう返事を作れません"
            case .halted(.subscriptionExpired): "サブスクリプション切れのため、返事をしませんでした"
            case .failed(.retriesExhausted): "返事を作れませんでした"
            case .failed(.badRequest): "今は返事を作れません"
            }
        }

        public var resendReason: ClientUsageEvent.ReplyRegenerateReason? {
            switch self {
            case .reading: nil
            case .halted: .halted
            case .failed(let reason): .failed(reason)
            }
        }
    }
}
