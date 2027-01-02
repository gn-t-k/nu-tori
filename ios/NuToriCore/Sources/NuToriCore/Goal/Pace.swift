// 手順と入力と期待値はサーバーの `computePace` と同じ（`docs/agents/shared-rules.md` の「ペース」）
public enum Pace: Hashable, Sendable {
    case onTrack(actualTenthsOfKilogramPerWeek: Int, requiredTenthsOfKilogramPerWeek: Int)
    case behind(
        shortfallTenthsOfKilogram: Int, actualTenthsOfKilogramPerWeek: Int,
        requiredTenthsOfKilogramPerWeek: Int)
    case inconclusive(weightRecordDayCount: Int)
    case pending
    case unavailable
    case maintenance(isWithinBand: Bool)

    public init?(
        judgedDay: CalendarDay, goal: Goal, achievedDay: CalendarDay?, weightTrend: WeightTrend?,
        weightRecordDays: [CalendarDay]
    ) {
        let days = weightTrend?.days ?? []
        let sign: Double
        let weightChange: Goal.WeightChange
        switch goal.direction {
        case .maintain:
            guard let trend = Self.trendKilograms(onOrBefore: judgedDay, in: days) else {
                return nil
            }
            self = .maintenance(
                isWithinBand: abs(trend - goal.targetWeightKilograms)
                    <= PaceRules.maintenanceBandKilograms + Self.tolerance)
            return
        case .lose(let change):
            sign = -1
            weightChange = change
        case .gain(let change):
            sign = 1
            weightChange = change
        }
        if judgedDay >= weightChange.deadlineDay || achievedDay.map({ judgedDay >= $0 }) == true {
            self = .unavailable
            return
        }
        let lastRest = goal.rests.last {
            $0.startedDay < $0.resumesDay && $0.startedDay <= judgedDay
        }
        if (lastRest?.resumesDay ?? goal.startedDay).distance(to: judgedDay) < PaceRules.windowDays
        {
            self = .pending
            return
        }
        let windowStart = judgedDay.advanced(by: -(PaceRules.windowDays - 1))
        let recordDayCount = Set(weightRecordDays.filter { windowStart <= $0 && $0 <= judgedDay })
            .count
        if recordDayCount < PaceRules.minimumWeightRecordDayCount {
            self = .inconclusive(weightRecordDayCount: recordDayCount)
            return
        }
        guard let judgedTrend = Self.trendKilograms(onOrBefore: judgedDay, in: days),
            let earlierTrend = Self.trendKilograms(
                onOrBefore: judgedDay.advanced(by: -PaceRules.windowDays), in: days)
        else {
            return nil
        }
        let actualPerWeek = (judgedTrend - earlierTrend) / 2
        let weeksToDeadline = Double(judgedDay.distance(to: weightChange.deadlineDay)) / 7
        let projected = judgedTrend + actualPerWeek * weeksToDeadline
        let actual = Self.roundedTenths(actualPerWeek)
        let required = Self.roundedTenths(
            (goal.targetWeightKilograms - judgedTrend) / weeksToDeadline)
        let shortfall = sign * (goal.targetWeightKilograms - projected)
        if shortfall <= Self.tolerance {
            self = .onTrack(
                actualTenthsOfKilogramPerWeek: actual, requiredTenthsOfKilogramPerWeek: required)
            return
        }
        self = .behind(
            shortfallTenthsOfKilogram: Int((shortfall * 10 - Self.tolerance).rounded(.up)),
            actualTenthsOfKilogramPerWeek: actual, requiredTenthsOfKilogramPerWeek: required)
    }

    private static func trendKilograms(
        onOrBefore day: CalendarDay, in days: [WeightTrend.Day]
    ) -> Double? {
        days.last { $0.day <= day }?.kilograms
    }

    // サーバーの Math.round と同じく、ちょうど半分は大きい側へ丸める（-0.25 kg/週は -0.2）。
    // Swift の rounded() は 0 から遠い側へ丸めるので使わない
    private static func roundedTenths(_ kilograms: Double) -> Int {
        Int((kilograms * 10 + 0.5).rounded(.down))
    }

    private static let tolerance = 1e-9
}
