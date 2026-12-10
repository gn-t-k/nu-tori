public import Foundation

public struct UnansweredNoticeLineVisibility: Equatable, Sendable {
    public init() {
        noticeIdsAbove = []
    }

    public mutating func note(_ position: CardPosition?) {
        guard let position else { return }
        if position.maxY <= 0 {
            noticeIdsAbove.insert(position.noticeId)
        } else {
            noticeIdsAbove.remove(position.noticeId)
        }
    }

    public func shows(_ line: UnansweredNoticeLine, listedDays: ArraySlice<Timeline.Day>) -> Bool {
        let noticeId = line.notice.id
        let isListed = listedDays.contains { $0.items.contains { $0.noticeId == noticeId } }
        return !isListed || noticeIdsAbove.contains(noticeId)
    }

    public struct CardPosition: Equatable, Sendable {
        public let noticeId: UUID
        public let maxY: Double

        public init(noticeId: UUID, maxY: Double) {
            self.noticeId = noticeId
            self.maxY = maxY
        }
    }

    private var noticeIdsAbove: Set<UUID>
}
