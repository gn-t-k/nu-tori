extension WeekRecap {
    public struct Weight: Hashable, Sendable {
        public let trendLine: TrendLine
        public let goalPath: GoalPath
        public let firstTrendKilograms: Double?
        public let lastTrendKilograms: Double?

        init(
            goal: Goal, shownDays: ClosedRange<CalendarDay>, days: [Day], records: GoalRecords
        ) {
            goalPath = GoalPath(goal: goal, shownDays: shownDays)
            let recordedDayCount = days.count { $0.weightKilograms != nil }
            trendLine =
                recordedDayCount < Self.minimumRecordedDays
                ? .tooFewRecordedDays
                : .drawn(records.weightTrend?.days.filter { shownDays.contains($0.day) } ?? [])
            firstTrendKilograms = records.trendKilograms(onOrBefore: shownDays.lowerBound)
            lastTrendKilograms = records.trendKilograms(onOrBefore: shownDays.upperBound)
        }

        public var trendText: String? {
            guard case .drawn = trendLine, let firstTrendKilograms, let lastTrendKilograms else {
                return nil
            }
            return
                "傾向 \(GoalText.kilogramsChange(from: firstTrendKilograms, to: lastTrendKilograms))"
        }

        public struct GoalPath: Hashable, Sendable {
            public let firstKilograms: Double
            public let lastKilograms: Double

            public init(firstKilograms: Double, lastKilograms: Double) {
                self.firstKilograms = firstKilograms
                self.lastKilograms = lastKilograms
            }

            init(goal: Goal, shownDays: ClosedRange<CalendarDay>) {
                func kilograms(on day: CalendarDay) -> Double {
                    guard let deadline = goal.direction.weightChange?.deadlineDay else {
                        return goal.targetWeightKilograms
                    }
                    let total = goal.startedDay.distance(to: deadline)
                    guard total > 0 else { return goal.targetWeightKilograms }
                    let elapsed = min(max(goal.startedDay.distance(to: day), 0), total)
                    return goal.startingWeightTrendKilograms
                        + (goal.targetWeightKilograms - goal.startingWeightTrendKilograms)
                        * Double(elapsed) / Double(total)
                }
                firstKilograms = kilograms(on: shownDays.lowerBound)
                lastKilograms = kilograms(on: shownDays.upperBound)
            }
        }

        public enum TrendLine: Hashable, Sendable {
            case drawn([WeightTrend.Day])
            case tooFewRecordedDays
        }

        private static let minimumRecordedDays = 4
    }
}
