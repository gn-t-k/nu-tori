public import Foundation

public struct ReplyProgress: Equatable, Sendable {
    public init(items: [Timeline.Item]) {
        var waiting: Set<UUID> = []
        var failed: Set<UUID> = []
        for case .sentText(let bubble) in items {
            switch bubble.replyLine {
            case .reading: waiting.insert(bubble.sentText.id)
            case .halted, .failed: failed.insert(bubble.sentText.id)
            case nil: break
            }
        }
        self.waiting = waiting
        self.failed = failed
        replied = Set(
            items.compactMap { item in
                if case .reply(let reply) = item, !reply.body.isEmpty {
                    reply.sentTextId
                } else {
                    nil
                }
            })
    }

    public func hasReplied(since earlier: ReplyProgress) -> Bool {
        !earlier.waiting.isDisjoint(with: replied)
    }

    public func hasFailed(since earlier: ReplyProgress) -> Bool {
        !earlier.waiting.isDisjoint(with: failed)
    }

    private let waiting: Set<UUID>
    private let replied: Set<UUID>
    private let failed: Set<UUID>
}
