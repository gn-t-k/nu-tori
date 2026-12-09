public enum UnansweredNoticeLine: Hashable, Sendable {
    case missedWeightRecord(NoticeCard)
    case goalSetup(Notice)

    public var notice: Notice {
        switch self {
        case .missedWeightRecord(let card): card.notice
        case .goalSetup(let notice): notice
        }
    }

    static func lines(weightNoticeAwaitingAnswer: NoticeCard?, notices: [Notice])
        -> [UnansweredNoticeLine]
    {
        let goalSetup = notices.first { $0.kind == .goalSetup && $0.response == nil }
        let lines =
            [weightNoticeAwaitingAnswer.map(UnansweredNoticeLine.missedWeightRecord)]
            + [goalSetup.map(UnansweredNoticeLine.goalSetup)]
        return lines.compactMap(\.self).sorted { $0.notice.issuedAt < $1.notice.issuedAt }
    }
}
