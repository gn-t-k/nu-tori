enum GoalStateText {
    static func achieved(_ goal: Goal) -> String {
        "\(WeightAmountText.kilograms(goal.targetWeightKilograms)) を達成しました"
    }

    static func deadlineReached(_ goal: Goal, records: GoalRecords) -> String {
        if let achievement = goal.achievement {
            return "\(GoalText.monthDay(achievement.achievedDay))に \(achieved(goal))"
        }
        guard let result = DeadlineResult(goal: goal, records: records) else {
            return "期限を迎えました"
        }
        return "期限を迎えました・あと \(GoalText.kilograms(tenths: result.remainingTenthsOfKilogram))"
    }

    static func keeping(_ goal: Goal) -> String {
        "\(WeightAmountText.kilograms(goal.targetWeightKilograms)) を保つ"
    }

    static func keepingWithBand(_ goal: Goal, day: CalendarDay, records: GoalRecords) -> String {
        guard let isWithinBand = isWithinBand(goal, day: day, records: records) else {
            return keeping(goal)
        }
        return "\(keeping(goal))・\(isWithinBand ? "保てています" : "保てていません")"
    }

    static func maintenanceRange(_ goal: Goal) -> String {
        "\(WeightAmountText.kilograms(goal.targetWeightKilograms)) ± \(WeightAmountText.kilograms(PaceRules.maintenanceBandKilograms)) の範囲"
    }

    static func isWithinBand(_ goal: Goal, day: CalendarDay, records: GoalRecords) -> Bool? {
        guard
            case .maintenance(let isWithinBand) = Pace(
                judgedDay: day, goal: goal, achievedDay: nil, weightTrend: records.weightTrend,
                weightRecordDays: records.weightRecords.map(\.day))
        else { return nil }
        return isWithinBand
    }

    static func pace(_ goal: Goal, day: CalendarDay, records: GoalRecords) -> Pace? {
        Pace(
            judgedDay: day, goal: goal, achievedDay: goal.achievement?.achievedDay,
            weightTrend: records.weightTrend, weightRecordDays: records.weightRecords.map(\.day))
    }
}
