import Foundation

public struct NoticeCard: Hashable, Sendable {
    public let notice: Notice
    public let form: Form

    public init(notice: Notice, form: Form) {
        self.notice = notice
        self.form = form
    }

    init?(unanswered notice: Notice, today: CalendarDay) {
        guard case .missedWeightRecord(let targetDay) = notice.kind else { return nil }
        self.init(
            notice: notice,
            form: targetDay == today ? .awaitingAnswer : .unansweredPastDay(targetDay: targetDay))
    }

    /// 知らせには時刻を付けないので（DESIGN.md の own-record-time）、いつもの時刻は文の中に書く
    public var body: String {
        "いつもは \(WeightAmountText.clock(clockTime)) までに記録しています。"
    }

    public enum Form: Hashable, Sendable {
        case awaitingAnswer
        case unansweredPastDay(targetDay: CalendarDay)
    }

    private var clockTime: ClockTime {
        ClockTime(containing: notice.issuedAt, in: notice.timeZone)
    }
}
