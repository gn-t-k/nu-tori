import Foundation

public struct RejectedSentTextLine: Hashable, Sendable {
    public let sentText: SentText
    public let subject: Subject

    public init(sentText: SentText, subject: Subject) {
        self.sentText = sentText
        self.subject = subject
    }

    public enum Subject: Hashable, Sendable {
        case send
        case resendAsConversation
        case resend
        case recordAsMeal
    }

    public enum Placement: Equatable, Sendable {
        case insteadOfBubble
        case belowBubble
    }

    public var placement: Placement {
        switch subject {
        case .send: .insteadOfBubble
        case .resendAsConversation, .resend, .recordAsMeal: .belowBubble
        }
    }

    public var text: String {
        switch subject {
        case .send:
            let clock = WeightAmountText.clock(
                ClockTime(containing: sentText.sentAt, in: sentText.timeZone))
            return "\(clock) の「\(Self.opening(of: sentText.body))」は、送れませんでした。"
        case .resendAsConversation:
            return "会話として送り直せませんでした。"
        case .resend:
            return "送り直せませんでした。"
        case .recordAsMeal:
            return "食事として記録できませんでした。"
        }
    }

    private static func opening(of body: String) -> String {
        let shownLength = 15
        return body.count > shownLength ? "\(body.prefix(shownLength))…" : body
    }
}
