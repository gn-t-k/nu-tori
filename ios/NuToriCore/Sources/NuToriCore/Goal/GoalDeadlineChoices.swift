import Foundation

/// 電波が無くても期限に答えられるよう、端末が開始の日から出す（ルートの `AGENTS.md` の基準1）
public struct GoalDeadlineChoices: Sendable, Equatable {
    public let startDay: CalendarDay
    public let earliestDay: CalendarDay
    public let latestDay: CalendarDay
    public let chips: [Chip]

    public init(startDay: CalendarDay) {
        self.startDay = startDay
        earliestDay = startDay.advanced(by: AcceptedDeadlineDays.minimum - 1)
        let latestDay = startDay.advanced(by: AcceptedDeadlineDays.maximum - 1)
        self.latestDay = latestDay
        chips = [1, 2, 3, 6].map { months in
            let day = Self.day(months: months, after: startDay)
            return day <= latestDay
                ? Chip(label: .months(months), day: day)
                : Chip(label: .weeks(AcceptedDeadlineDays.maximum / 7), day: latestDay)
        }
    }

    public var initialDay: CalendarDay {
        guard let chip = chips.first(where: { $0.label == .months(3) }) else {
            preconditionFailure("3か月後のチップが無い")
        }
        return chip.day
    }

    public func contains(_ day: CalendarDay) -> Bool {
        (earliestDay...latestDay).contains(day)
    }

    public struct Chip: Sendable, Equatable {
        public let label: Label
        public let day: CalendarDay
    }

    public enum Label: Sendable, Equatable {
        case months(Int)
        case weeks(Int)
    }

    private static func day(months: Int, after start: CalendarDay) -> CalendarDay {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .gmt
        guard
            let startDate = calendar.date(
                from: DateComponents(year: start.year, month: start.month, day: start.day)),
            let date = calendar.date(byAdding: .month, value: months, to: startDate)
        else { return start.advanced(by: months * 30) }
        return CalendarDay(containing: date, in: .gmt)
    }
}
