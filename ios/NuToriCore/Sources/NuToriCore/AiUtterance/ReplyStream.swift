public import Foundation
public import NuToriAPI

public struct ReplyStream: Hashable, Sendable {
    public private(set) var replyId: UUID?
    public private(set) var text: String

    public init() {
        replyId = nil
        text = ""
    }

    public mutating func receive(_ event: ReplyStreamEvent) {
        switch event {
        case .replyStarted(let replyId):
            self.replyId = replyId
            text = ""
        case .textDelta(let delta):
            text += delta
        case .textDiscarded:
            text = ""
        case .replied(let replyId):
            self.replyId = replyId
        case .classifiedAsMeal, .replyHalted, .replyFailed:
            text = ""
        }
    }

    func growingReply(sentTextId: UUID) -> TimelineReply? {
        guard let replyId, !text.isEmpty else { return nil }
        return TimelineReply(
            id: replyId, sentTextId: sentTextId, body: text, isGrowing: true, referencedMeals: [],
            mealCorrections: nil)
    }
}
