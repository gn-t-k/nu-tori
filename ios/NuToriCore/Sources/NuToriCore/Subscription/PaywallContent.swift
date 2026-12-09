import Foundation

public struct PaywallContent: Equatable, Sendable {
    public let headline: String
    public let paymentStart: String?
    public let renewalSchedule: [String]

    public init?(standing: SubscriptionStanding, today: CalendarDay) {
        let schedule = [
            "月額を選んだ場合: 1か月ごと（次は\(GoalText.monthDay(Self.adding(months: 1, to: today)))）",
            "年額を選んだ場合: 1年ごと（次は\(Self.yearMonthDay(Self.adding(months: 12, to: today)))）",
        ]
        switch standing {
        case .testUser:
            return nil
        case .freeTrial(_, let remainingDays):
            headline = Self.featuresHeadline
            paymentStart = "今日から。無料体験の残り \(remainingDays) 日はなくなります"
            renewalSchedule = schedule
        case .expired:
            headline = Self.subscriptionRequired
            paymentStart = "今日から"
            renewalSchedule = schedule
        case .subscribed:
            headline = Self.featuresHeadline
            paymentStart = nil
            renewalSchedule = []
        }
    }

    public static let subscriptionRequired = "撮って記録するには、サブスクリプションが必要です"

    public static let features = [
        "撮った写真から、料理と量を推定する",
        "体重の傾向と食べた量から、1日の目安を見直す",
        "書いた文に返事をする",
    ]

    public static let keepsWithoutSubscription =
        "体重の記録と傾向、これまでの記録の見返しは、サブスクリプションが無くてもずっとできます。"

    public static let renewal = "解約しない限り、自動で更新します。"

    public static let cancellation =
        "iPhone の設定 → Apple アカウント → サブスクリプションから。更新日の24時間前までに解約すれば次の請求はありません"

    private static let featuresHeadline = "撮るだけで、1日の目安が体に合っていく"

    /// 次の月に同じ日が無ければ、その月の終わりの日にする（App Store の更新日と同じ）
    private static func adding(months: Int, to day: CalendarDay) -> CalendarDay {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(secondsFromGMT: 0)!
        let start = calendar.date(
            from: DateComponents(year: day.year, month: day.month, day: day.day))!
        let added = calendar.date(byAdding: .month, value: months, to: start)!
        return CalendarDay(containing: added, utcOffsetSeconds: 0)
    }

    private static func yearMonthDay(_ day: CalendarDay) -> String {
        "\(day.year)年\(GoalText.monthDay(day))"
    }
}
