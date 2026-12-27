import Foundation

public struct NoticeCard: Hashable, Sendable {
    public let notice: Notice
    public let form: Form
    private let usualWeighingTime: UsualWeighingTime?

    public init(notice: Notice, form: Form, usualWeighingTime: UsualWeighingTime?) {
        self.notice = notice
        self.form = form
        self.usualWeighingTime = usualWeighingTime
    }

    init?(unanswered notice: Notice, today: CalendarDay, usualWeighingTime: UsualWeighingTime?) {
        guard case .missedWeightRecord(let targetDay) = notice.kind else { return nil }
        self.init(
            notice: notice,
            form: targetDay == today ? .awaitingAnswer : .unansweredPastDay(targetDay: targetDay),
            usualWeighingTime: usualWeighingTime)
    }

    // 知らせには時刻を付けないので、いつもの時刻は文の中に書く
    public var body: String {
        guard !wasIssuedBeforeLearningUsualTime else {
            return switch form {
            case .awaitingAnswer: "量ったら、ここで記録できます。"
            case .unansweredPastDay: "この日の記録はありません。"
            }
        }
        return "いつもは \(WeightAmountText.clock(clockTime)) までに記録しています。"
    }

    public enum Form: Hashable, Sendable {
        case awaitingAnswer
        case unansweredPastDay(targetDay: CalendarDay)
    }

    private var wasIssuedBeforeLearningUsualTime: Bool {
        let firstUseClockTime = MissedWeightRecordPlan.clockTime(after: nil)
        guard clockTime == firstUseClockTime else { return false }
        guard let usualWeighingTime else { return true }
        return MissedWeightRecordPlan.clockTime(after: usualWeighingTime) != firstUseClockTime
    }

    private var clockTime: ClockTime {
        ClockTime(containing: notice.issuedAt, in: notice.timeZone)
    }
}
