public import Foundation

extension Timeline {
    public struct Conversation: Sendable {
        public static let none = Conversation(
            sentTexts: [], statuses: [:], replies: [], streams: [:])

        public let sentTexts: [SentText]
        public let statuses: [UUID: SentTextStatus]
        public let replies: [AiUtterance]
        public let streams: [UUID: ReplyStream]

        public init(
            sentTexts: [SentText],
            statuses: [UUID: SentTextStatus],
            replies: [AiUtterance],
            streams: [UUID: ReplyStream]
        ) {
            self.sentTexts = sentTexts
            self.statuses = statuses
            self.replies = replies
            self.streams = streams
        }

        public func sentTextIdsAwaitingResponse(undelivered: UndeliveredRecords) -> Set<UUID> {
            Set(
                sentTexts.map(\.id).filter {
                    !undelivered.containsSentText(id: $0) && Self.awaitsResponse(statuses[$0])
                })
        }

        static func awaitsResponse(_ status: SentTextStatus?) -> Bool {
            if case .awaiting = Response(status) { true } else { false }
        }

        enum Response {
            case awaiting
            case arrived(SentTextBubble.ReplyLine?)

            init(_ status: SentTextStatus?) {
                guard let status else {
                    self = .awaiting
                    return
                }
                switch (status.classification, status.reply) {
                case (.pending, _), (.conversation, .notRequested), (.conversation, .awaiting):
                    self = .awaiting
                case (.meal, _): self = .arrived(nil)
                case (.conversation, .replied): self = .arrived(.reading)
                case (.conversation, .halted(let reason)): self = .arrived(.halted(reason))
                case (.conversation, .failed(let reason)): self = .arrived(.failed(reason))
                }
            }
        }
    }

    struct ConversationItems {
        let bubbles: [SentTextBubble]
        let replies: [UUID: [TimelineReply]]
        let separateLines: [RejectedSentTextLine]

        let joinedMealIds: Set<UUID>

        init(
            _ conversation: Conversation,
            rejectedLines: [RejectedSentTextLine],
            cardsByMealId: [UUID: MealCard],
            undelivered: UndeliveredRecords
        ) {
            let sentTextIds = Set(conversation.sentTexts.map(\.id))
            // 文の無い写真の会話から記録した食事は、送った文章の ID を持たずに届く
            let sentTextIdsByPhotoId = Dictionary(
                conversation.sentTexts.flatMap { sentText in
                    sentText.photoIds.map { ($0, sentText.id) }
                }, uniquingKeysWith: { first, _ in first })
            var joinedMeals: [UUID: [MealCard]] = [:]
            for card in cardsByMealId.values {
                guard
                    let sentTextId = card.meal.sentTextId
                        ?? card.meal.photoIds.lazy.compactMap({ sentTextIdsByPhotoId[$0] }).first,
                    sentTextIds.contains(sentTextId)
                else { continue }
                joinedMeals[sentTextId, default: []].append(card)
            }
            joinedMealIds = Set(joinedMeals.values.joined().map(\.meal.id))
            let linesBelowBubble = Dictionary(
                rejectedLines.filter {
                    $0.placement == .belowBubble && sentTextIds.contains($0.sentText.id)
                }.map { ($0.sentText.id, $0) },
                uniquingKeysWith: { _, latest in latest })
            separateLines = rejectedLines.filter { linesBelowBubble[$0.sentText.id] != $0 }
            let replyIds = Set(conversation.replies.map(\.id))
            let records = conversation.replies.filter { sentTextIds.contains($0.sentTextId) }.map {
                TimelineReply(
                    id: $0.id, sentTextId: $0.sentTextId, body: $0.body, isGrowing: false,
                    // 消えた食事は並べない。跡を残すと、消したつもりのものが残る（#452）
                    referencedMeals: $0.mealIds.compactMap { cardsByMealId[$0] },
                    mealCorrections: ReplyMealCorrections(
                        of: $0, in: cardsByMealId, undelivered: undelivered))
            }
            let growing = conversation.streams.compactMap { sentTextId, stream in
                sentTextIds.contains(sentTextId)
                    ? stream.growingReply(sentTextId: sentTextId) : nil
            }.filter { !replyIds.contains($0.id) }
            let replies = Dictionary(grouping: records + growing, by: \.sentTextId)
            self.replies = replies
            bubbles = conversation.sentTexts.map { sentText in
                SentTextBubble(
                    sentText: sentText,
                    meals: (joinedMeals[sentText.id] ?? []).sorted {
                        ($0.meal.eatenAt, $0.meal.id.uuidString)
                            < ($1.meal.eatenAt, $1.meal.id.uuidString)
                    },
                    replyLine: undelivered.containsSentText(id: sentText.id)
                        ? nil
                        : Self.replyLine(
                            status: conversation.statuses[sentText.id],
                            hasReply: replies[sentText.id]?.contains { !$0.body.isEmpty } ?? false
                        ),
                    rejectedLine: linesBelowBubble[sentText.id])
            }
        }

        private static func replyLine(status: SentTextStatus?, hasReply: Bool)
            -> SentTextBubble.ReplyLine?
        {
            guard !hasReply else { return nil }
            switch Conversation.Response(status) {
            case .awaiting: return .reading
            case .arrived(let line): return line
            }
        }
    }
}

extension Timeline {
    public var hasGrowingReply: Bool {
        days.contains { day in
            day.items.contains { item in
                if case .reply(let reply) = item { reply.isGrowing } else { false }
            }
        }
    }
}

extension SentText {
    public var day: CalendarDay {
        CalendarDay(containing: sentAt, in: timeZone)
    }
}
