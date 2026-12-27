public enum ComposerExample: Hashable, Sendable {
    case eatenMeal
    case lunchIdea
    case dinnerIdea
    case dayReview
    case caption

    public var text: String {
        switch self {
        case .eatenMeal: "例：昼にカレー食べた"
        case .lunchIdea: "例：昼なに食べよう？"
        case .dinnerIdea: "例：夜なに食べよう？"
        case .dayReview: "例：今日どうだった？"
        case .caption: "例：ごはん少なめ"
        }
    }

    init(mealTimes: [ClockTime], now: ClockTime) {
        guard let last = mealTimes.map(\.minuteOfDay).max() else {
            self = .eatenMeal
            return
        }
        if last >= Self.dinnerStart {
            self = .dayReview
        } else if last < Self.lunchStart, now.minuteOfDay < Self.lunchEnd {
            self = .lunchIdea
        } else {
            self = .dinnerIdea
        }
    }

    // サーバーが食後のフィードバックで使う食事の時間帯（compute-meal-slot.ts）とそろえる
    private static let lunchStart = ClockTime(hour: 10, minute: 30).minuteOfDay
    private static let lunchEnd = ClockTime(hour: 15, minute: 0).minuteOfDay
    private static let dinnerStart = ClockTime(hour: 17, minute: 0).minuteOfDay
}

extension ClockTime {
    fileprivate var minuteOfDay: Int { hour * 60 + minute }
}
