extension GoalOverview {
    public struct Card: Hashable, Sendable {
        public let summary: String
        public let title: String
        public let detail: String?
        public let lateAchievement: String?
        public let action: Action
        public let continuingNote: String

        public init(
            summary: String, title: String, detail: String?, lateAchievement: String?,
            action: Action, continuingNote: String
        ) {
            self.summary = summary
            self.title = title
            self.detail = detail
            self.lateAchievement = lateAchievement
            self.action = action
            self.continuingNote = continuingNote
        }

        init?(status: GoalStatus, today: CalendarDay, records: GoalRecords) {
            switch status {
            case .noGoal:
                return nil
            case .inProgress(let goal):
                self.init(inProgress: goal, today: today, records: records)
            case .achievedBeforeDeadline(let goal):
                self.init(achieved: goal, today: today, records: records)
            case .deadlineReached(let goal):
                self.init(deadlineReached: goal, records: records)
            case .maintainingAfterDeadline(let goal, let previous):
                let deadline = previous.direction.weightChange.map {
                    "\(GoalText.monthDay($0.deadlineDay))の期限のあと"
                }
                self.init(
                    summary: Self.summary(of: goal), title: Self.keepingTitle(goal),
                    detail: [
                        Self.bandDetail(goal: goal, today: today, records: records).map {
                            "\($0)。"
                        },
                        "\(deadline ?? "期限のあと")次の目標を選ばなかったので、\(Self.keepingTitle(goal))目標で続けています。",
                    ].compactMap(\.self).joined(),
                    lateAchievement: nil, action: .setNextGoal,
                    continuingNote: Self.continuingNote(goal))
            }
        }

        private init(inProgress goal: Goal, today: CalendarDay, records: GoalRecords) {
            guard let weightChange = goal.direction.weightChange else {
                self.init(
                    summary: Self.summary(of: goal), title: Self.keepingTitle(goal),
                    detail: Self.bandDetail(goal: goal, today: today, records: records),
                    lateAchievement: nil, action: .switchGoal,
                    continuingNote: Self.continuingNote(goal))
                return
            }
            let destination =
                "\(GoalText.monthDay(weightChange.deadlineDay))までに \(WeightAmountText.kilograms(goal.targetWeightKilograms))"
            if let rest = goal.rest(on: today) {
                let name = GoalText.directionName(goal.direction)
                self.init(
                    summary: "\(name)を休み中",
                    title: "休みは\(GoalText.remainingDays(of: rest, on: today))",
                    detail:
                        "\(GoalText.monthDay(rest.resumesDay))から\(name)に戻ります。\(destination)",
                    lateAchievement: nil, action: .switchGoal,
                    continuingNote: Self.continuingNote(goal))
                return
            }
            self.init(
                summary: Self.summary(of: goal), title: destination, detail: nil,
                lateAchievement: nil, action: .switchGoal,
                continuingNote: Self.continuingNote(goal))
        }

        private init(achieved goal: Goal, today: CalendarDay, records: GoalRecords) {
            let early: String? =
                if let achievement = goal.achievement,
                    let weightChange = goal.direction.weightChange
                {
                    "期限より \(achievement.achievedDay.distance(to: weightChange.deadlineDay)) 日早い"
                } else { nil }
            let trend = records.trendKilograms(onOrBefore: today).map {
                "傾向 \(WeightAmountText.kilograms($0))"
            }
            let facts = [early, trend].compactMap(\.self)
            self.init(
                summary: Self.summary(of: goal),
                title: "\(WeightAmountText.kilograms(goal.targetWeightKilograms)) を達成しました",
                detail: facts.isEmpty ? nil : facts.joined(separator: "・"),
                lateAchievement: nil, action: .chooseNextGoal,
                continuingNote: Self.continuingNote(goal))
        }

        private init(deadlineReached goal: Goal, records: GoalRecords) {
            let result = DeadlineResult(goal: goal, records: records)
            let maintenanceDay = goal.direction.weightChange.map(\.deadlineDay.firstMondayAfter)
            let title = result.map {
                "\(WeightAmountText.kilograms($0.deadlineWeightTrendKilograms)) で期限を迎えました"
            }
            let fallback = maintenanceDay.map {
                "選ばなければ、\(GoalText.monthDayWithWeekday($0))から今の体重を保つ目標で続けます。"
            }
            self.init(
                summary: Self.summary(of: goal), title: title ?? "期限を迎えました",
                detail: [result.map { "\($0.text)。" }, fallback].compactMap(\.self).joined(),
                lateAchievement: goal.achievement.map {
                    "\(GoalText.monthDay($0.achievedDay))に \(WeightAmountText.kilograms(goal.targetWeightKilograms)) を達成しました"
                },
                action: .chooseNextGoal, continuingNote: Self.continuingNote(goal))
        }

        private static func summary(of goal: Goal) -> String {
            let name = GoalText.directionName(goal.direction)
            guard let weightChange = goal.direction.weightChange else {
                return "\(name) \(GoalText.monthDay(goal.startedDay))から・期限なし"
            }
            return "\(name) \(GoalText.dayRange(goal.startedDay, weightChange.deadlineDay))"
        }

        private static func continuingNote(_ goal: Goal) -> String {
            let name = GoalText.directionName(goal.direction)
            let target = WeightAmountText.kilograms(goal.targetWeightKilograms)
            let current =
                if let weightChange = goal.direction.weightChange {
                    "\(name)・\(GoalText.monthDay(weightChange.deadlineDay))までに \(target)"
                } else {
                    "\(name)・\(target) を保つ"
                }
            return "今の目標（\(current)）は、新しい目標が決まるまで続きます。"
        }

        private static func keepingTitle(_ goal: Goal) -> String {
            "\(WeightAmountText.kilograms(goal.targetWeightKilograms)) を保つ"
        }

        private static func bandDetail(goal: Goal, today: CalendarDay, records: GoalRecords)
            -> String?
        {
            guard let trend = records.trendKilograms(onOrBefore: today),
                case .maintenance(let isWithinBand) = Pace(
                    judgedDay: today, goal: goal, achievedDay: nil,
                    weightTrend: records.weightTrend,
                    weightRecordDays: records.weightRecords.map(\.day))
            else { return nil }
            return
                "傾向 \(WeightAmountText.kilograms(trend))・\(isWithinBand ? "保てています" : "保てていません")"
        }

        public enum Action: Hashable, Sendable {
            case switchGoal
            case chooseNextGoal
            case setNextGoal
        }
    }
}
