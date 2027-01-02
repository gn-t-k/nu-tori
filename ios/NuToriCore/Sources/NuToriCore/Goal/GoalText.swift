import Foundation

enum GoalText {
    static func monthDay(_ day: CalendarDay) -> String {
        "\(day.month)月\(day.day)日"
    }

    static func dayRange(_ start: CalendarDay, _ end: CalendarDay) -> String {
        let endText = start.month == end.month ? "\(end.day)日" : monthDay(end)
        return "\(monthDay(start))〜\(endText)"
    }

    static func monthDayWithWeekday(_ day: CalendarDay) -> String {
        let weekdays = ["月", "火", "水", "木", "金", "土", "日"]
        return "\(monthDay(day))（\(weekdays[day.startOfWeek.distance(to: day)])）"
    }

    static func remainingDays(of rest: Goal.Rest, on today: CalendarDay) -> String {
        "あと \(today.distance(to: rest.resumesDay)) 日"
    }

    static func directionName(_ direction: Goal.Direction) -> String {
        switch direction {
        case .lose: "減量"
        case .gain: "増量"
        case .maintain: "維持"
        }
    }

    static func kilogramsChange(from start: Double, to end: Double) -> String {
        let startText = String(
            format: "%.1f", locale: Locale(identifier: "en_US_POSIX"), (start * 10).rounded() / 10)
        return "\(startText) → \(WeightAmountText.kilograms(end))"
    }

    static func signedKilograms(tenths: Int) -> String {
        "\(sign(of: tenths))\(kilograms(tenths: tenths))"
    }

    static func kilograms(tenths: Int) -> String {
        "\(abs(tenths) / 10).\(abs(tenths) % 10) kg"
    }

    static func signedKilocalories(_ kilocalories: Int) -> String {
        "\(sign(of: kilocalories))\(NutritionText.kilocalories(abs(kilocalories)))"
    }

    static func tenths(_ kilograms: Double) -> Int {
        Int((kilograms * 10).rounded())
    }

    private static func sign(of value: Int) -> String {
        value > 0 ? "+" : value < 0 ? "−" : ""
    }
}
