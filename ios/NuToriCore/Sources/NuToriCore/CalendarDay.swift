public import Foundation

public struct CalendarDay: Codable, Hashable, Sendable {
    public let year: Int
    public let month: Int
    public let day: Int

    public init(year: Int, month: Int, day: Int) {
        self.year = year
        self.month = month
        self.day = day
    }

    public init(containing instant: Date, utcOffsetSeconds: Int) {
        let localInstant = instant.addingTimeInterval(TimeInterval(utcOffsetSeconds))
        let calendar = Self.utcCalendar
        self.init(
            year: calendar.component(.year, from: localInstant),
            month: calendar.component(.month, from: localInstant),
            day: calendar.component(.day, from: localInstant)
        )
    }

    public init(containing instant: Date, in timeZone: TimeZone) {
        self.init(containing: instant, utcOffsetSeconds: timeZone.secondsFromGMT(for: instant))
    }

    public init?(yearMonthDay text: String) {
        let parts = text.split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 3, let year = Int(parts[0]), let month = Int(parts[1]),
            let day = Int(parts[2])
        else {
            return nil
        }
        // Calendar は暦に無い日を次の月へ繰り越すので、日付に戻して同じ年月日かで確かめる
        guard
            let instant = Self.utcCalendar.date(
                from: DateComponents(year: year, month: month, day: day))
        else {
            return nil
        }
        let carried = CalendarDay(containing: instant, utcOffsetSeconds: 0)
        guard carried == CalendarDay(year: year, month: month, day: day) else {
            return nil
        }
        self = carried
    }

    public var yearMonthDay: String {
        String(format: "%04d-%02d-%02d", year, month, day)
    }

    // その日の、そのタイムゾーンでの正午。日付だけを選ぶ部品（DatePicker）に渡す時刻で、夏時間の切り替えで日がずれないよう日の真ん中にする
    public func noon(in timeZone: TimeZone) -> Date {
        // 年月日の揃った DateComponents は、グレゴリオ暦ではいつも時刻になる
        Self.gregorianCalendar(in: timeZone).date(
            from: DateComponents(year: year, month: month, day: day, hour: 12))!
    }

    // 夏時間で飛んだ時計の時刻は、Calendar がそのあとの時刻に寄せる
    func instant(at clockTime: ClockTime, in timeZone: TimeZone) -> Date? {
        Self.gregorianCalendar(in: timeZone).date(
            from: DateComponents(
                year: year, month: month, day: day, hour: clockTime.hour,
                minute: clockTime.minute))
    }

    public var startOfWeek: CalendarDay {
        // weekday は日曜が 1、月曜が 2
        let daysSinceMonday = (Self.utcCalendar.component(.weekday, from: startInUTC) + 5) % 7
        return advanced(by: -daysSinceMonday)
    }

    var firstMondayAfter: CalendarDay {
        startOfWeek.advanced(by: 7)
    }
}

extension CalendarDay: Strideable {
    // 書かないと Strideable の既定の == が使われ、比べるたびに Calendar で日数の差を計算する
    public static func == (lhs: CalendarDay, rhs: CalendarDay) -> Bool {
        (lhs.year, lhs.month, lhs.day) == (rhs.year, rhs.month, rhs.day)
    }

    public static func < (lhs: CalendarDay, rhs: CalendarDay) -> Bool {
        (lhs.year, lhs.month, lhs.day) < (rhs.year, rhs.month, rhs.day)
    }

    public func distance(to other: CalendarDay) -> Int {
        Self.utcCalendar.dateComponents([.day], from: startInUTC, to: other.startInUTC).day!
    }

    public func advanced(by days: Int) -> CalendarDay {
        let instant = Self.utcCalendar.date(byAdding: .day, value: days, to: startInUTC)!
        return CalendarDay(containing: instant, utcOffsetSeconds: 0)
    }
}

extension CalendarDay {
    private static let utcCalendar = gregorianCalendar(in: .gmt)

    private var startInUTC: Date {
        Self.utcCalendar.date(from: DateComponents(year: year, month: month, day: day))!
    }

    private static func gregorianCalendar(in timeZone: TimeZone) -> Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        return calendar
    }
}
