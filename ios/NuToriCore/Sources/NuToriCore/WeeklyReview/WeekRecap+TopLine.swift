extension WeekRecap {
    public struct TopLine: Hashable, Sendable {
        public let headline: String
        public let detail: Detail

        public init(headline: String, detail: Detail) {
            self.headline = headline
            self.detail = detail
        }

        public enum Detail: Hashable, Sendable {
            case sentence(String)
            case paceRows([PaceRow])
        }

        public struct PaceRow: Hashable, Sendable {
            public let label: String
            public let value: String

            public init(label: String, value: String) {
                self.label = label
                self.value = value
            }
        }

        init?(goal: Goal, judgedDay: CalendarDay, records: GoalRecords) {
            guard
                let pace = Pace(
                    judgedDay: judgedDay, goal: goal, achievedDay: goal.achievement?.achievedDay,
                    weightTrend: records.weightTrend,
                    weightRecordDays: records.weightRecords.map(\.day))
            else { return nil }
            switch pace {
            case .onTrack(let actual, let required):
                self.init(
                    headline: "間に合うペースです",
                    detail: .paceRows(Self.paceRows(actual: actual, required: required)))
            case .behind(let shortfall, let actual, let required):
                self.init(
                    headline: "このままだと期限に \(GoalText.kilograms(tenths: shortfall)) 届きません",
                    detail: .paceRows(Self.paceRows(actual: actual, required: required)))
            case .inconclusive(let count):
                self.init(
                    headline: "間に合うかはまだわかりません",
                    detail: .sentence("直近 14 日の体重の記録が \(count) 日なので、傾向が定まっていません。"))
            case .pending:
                let isAfterRest = goal.lastRest(startedOnOrBefore: judgedDay) != nil
                self.init(
                    headline: "間に合うかはまだわかりません",
                    detail: .sentence("\(isAfterRest ? "休みが終わって" : "目標を立てて") 14 日たつと出ます。"))
            case .unavailable:
                self.init(unavailableFor: goal, judgedDay: judgedDay, records: records)
            case .maintenance(let isWithinBand):
                guard let trend = records.trendKilograms(onOrBefore: judgedDay) else { return nil }
                let range = GoalStateText.maintenanceRange(goal)
                self.init(
                    headline: isWithinBand ? "保てています" : "保てていません",
                    detail: .sentence(
                        "体重の傾向は \(WeightAmountText.kilograms(trend)) で、\(range)\(isWithinBand ? "に入っています。" : "から外れています。")"
                    ))
            }
        }

        private init?(unavailableFor goal: Goal, judgedDay: CalendarDay, records: GoalRecords) {
            guard let weightChange = goal.direction.weightChange else { return nil }
            let deadline = weightChange.deadlineDay
            if let achievement = goal.achievement, achievement.achievedDay <= judgedDay,
                achievement.achievedDay <= deadline
            {
                let reached =
                    "\(GoalText.monthDay(achievement.achievedDay))に、体重の傾向が \(WeightAmountText.kilograms(goal.targetWeightKilograms)) に届きました。"
                if achievement.achievedDay >= judgedDay.startOfWeek {
                    self.init(headline: "目標に届いた週です", detail: .sentence(reached))
                } else {
                    self.init(
                        headline: "目標に届いています",
                        detail: .sentence(goal.closure == nil ? "\(reached)次の目標を選べます。" : reached))
                }
                return
            }
            let result = DeadlineResult(goal: goal, records: records).map {
                "\(GoalText.monthDay(deadline))の結果は、\($0.text) でした。"
            }
            self.init(
                headline: "期限の週です",
                detail: .sentence(result ?? "\(GoalText.monthDay(deadline))が期限でした。"))
        }

        private static func paceRows(actual: Int, required: Int) -> [PaceRow] {
            [
                PaceRow(label: "いまのペース", value: "\(GoalText.signedKilograms(tenths: actual))／週"),
                PaceRow(
                    label: "期限に間に合うペース", value: "\(GoalText.signedKilograms(tenths: required))／週"),
            ]
        }
    }
}
