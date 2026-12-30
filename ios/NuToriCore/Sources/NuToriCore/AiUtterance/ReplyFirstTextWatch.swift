public import Foundation

public struct ReplyFirstTextWatch: Sendable {
    public init() {}

    public mutating func note(_ timeline: Timeline, at now: Date) -> [ClientUsageEvent] {
        var awaiting: Set<UUID> = []
        var shown: [UUID: Bool] = [:]
        for item in timeline.days.flatMap(\.items) {
            switch item {
            case .sentText(let bubble):
                if timeline.isUndelivered(item) || bubble.replyLine == .reading {
                    awaiting.insert(bubble.sentText.id)
                }
            case .reply(let reply):
                if !reply.body.isEmpty {
                    shown[reply.sentTextId] = reply.isGrowing
                }
            case .weightRecord, .rejectedWeightLine, .meal, .rejectedMealLine, .notice,
                .goalSetupNotice, .weeklyReviewCard, .dailyGuideChangeNotice, .goalNotice,
                .missingMealQuestion,
                .rejectedSentTextLine, .personalNoteReading, .mealFeedback, .subscriptionNotice,
                .reminderGuide, .appStoreRatingGuide:
                continue
            }
        }
        var events: [ClientUsageEvent] = []
        for (sentTextId, since) in waitingSince {
            if let watched = shown[sentTextId] {
                events.append(
                    .replyFirstTextShown(
                        sinceSent: .seconds(now.timeIntervalSince(since)), watched: watched))
                waitingSince[sentTextId] = nil
            } else if !awaiting.contains(sentTextId) {
                waitingSince[sentTextId] = nil
            }
        }
        for sentTextId in awaiting where waitingSince[sentTextId] == nil {
            waitingSince[sentTextId] = now
        }
        return events
    }

    private var waitingSince: [UUID: Date] = [:]
}
