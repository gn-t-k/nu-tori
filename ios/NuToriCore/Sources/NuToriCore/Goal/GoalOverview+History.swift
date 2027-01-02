import NuToriAPI

extension GoalOverview {
    public struct EnergyChart: Hashable, Sendable {
        public let bars: Bars
        public let graph: Graph?

        init?(
            status: GoalStatus, today: CalendarDay, dailyGuide: DailyGuide?,
            records: GoalRecords
        ) {
            let goal: Goal
            switch status {
            case .inProgress(let current), .maintainingAfterDeadline(let current, _):
                goal = current
            case .noGoal, .achievedBeforeDeadline, .deadlineReached:
                return nil
            }
            guard let dailyGuide,
                let estimate = records.expenditureEstimates.first(where: {
                    $0.id == dailyGuide.expenditureEstimateId
                })
            else { return nil }
            bars = Bars(
                expenditureKilocalories: estimate.expenditureKilocalories,
                dailyGuideKilocalories: (goal.rest(on: today)?.dailyGuide ?? dailyGuide.amounts)
                    .energyKilocalories)
            let reviewed = records.dailyGuides
                .filter { $0.goalId == goal.id }
                .sorted { $0.effectiveDay < $1.effectiveDay }
                .compactMap { guide in
                    records.expenditureEstimates
                        .first { $0.id == guide.expenditureEstimateId }
                        .map { (guide: guide, estimate: $0) }
                }
            guard reviewed.count >= Self.minimumPointsToDraw else {
                graph = nil
                return
            }
            let days =
                goal
                .startedDay...max(
                    goal.startedDay, goal.direction.weightChange?.deadlineDay ?? today)
            let restEdges = goal.rests
                .filter { $0.startedDay < $0.resumesDay }
                .flatMap { [$0.startedDay, $0.resumesDay] }
                .filter { $0 <= today && days.contains($0) }
            let points = Set(reviewed.map(\.guide.effectiveDay) + restEdges).sorted()
                .compactMap { day in
                    reviewed.last { $0.guide.effectiveDay <= day }.map {
                        Point(
                            day: day, expenditureKilocalories: $0.estimate.expenditureKilocalories,
                            dailyGuideKilocalories: (goal.rest(on: day)?.dailyGuide
                                ?? $0.guide.amounts)
                                .energyKilocalories)
                    }
                }
            graph = Graph(
                days: days, points: points,
                deferredDays: records.weeklyReviews.compactMap { review in
                    guard case .deferred(_, let goalId) = review.outcome, goalId == goal.id,
                        days.contains(review.effectiveDay)
                    else { return nil }
                    return review.effectiveDay
                }.sorted())
        }

        public struct Bars: Hashable, Sendable {
            public let expenditureKilocalories: Int
            public let dailyGuideKilocalories: Int

            public init(expenditureKilocalories: Int, dailyGuideKilocalories: Int) {
                self.expenditureKilocalories = expenditureKilocalories
                self.dailyGuideKilocalories = dailyGuideKilocalories
            }

            public var gap: String? {
                let difference = dailyGuideKilocalories - expenditureKilocalories
                guard difference != 0 else { return nil }
                return
                    "\(difference < 0 ? "減らす分" : "足す分") \(GoalText.signedKilocalories(difference))"
            }
        }

        private static let minimumPointsToDraw = 3

        public struct Graph: Hashable, Sendable {
            public let days: ClosedRange<CalendarDay>
            public let points: [Point]
            public let deferredDays: [CalendarDay]

            public init(
                days: ClosedRange<CalendarDay>, points: [Point], deferredDays: [CalendarDay]
            ) {
                self.days = days
                self.points = points
                self.deferredDays = deferredDays
            }
        }

        public struct Point: Hashable, Sendable {
            public let day: CalendarDay
            public let expenditureKilocalories: Int
            public let dailyGuideKilocalories: Int

            public init(day: CalendarDay, expenditureKilocalories: Int, dailyGuideKilocalories: Int)
            {
                self.day = day
                self.expenditureKilocalories = expenditureKilocalories
                self.dailyGuideKilocalories = dailyGuideKilocalories
            }
        }
    }

    public struct WeightChart: Hashable, Sendable {
        public let title: String
        public let days: ClosedRange<CalendarDay>
        public let trend: [WeightTrend.Day]
        public let progress: Progress?

        init(status: GoalStatus, goal: Goal, today: CalendarDay, records: GoalRecords) {
            if case .deadlineReached = status {
                title = "体重の歩み"
            } else {
                title = "体重の傾向"
            }
            let days =
                goal
                .startedDay...max(
                    goal.startedDay, goal.direction.weightChange?.deadlineDay ?? today)
            self.days = days
            trend = records.weightTrend?.days.filter { days.contains($0.day) } ?? []
            progress =
                if case .inProgress = status {
                    Progress(goal: goal, today: today, records: records)
                } else { nil }
        }

        public struct Progress: Hashable, Sendable {
            public let remainingKilograms: String?
            public let remainingDays: String
            public let pace: String?

            public init(remainingKilograms: String?, remainingDays: String, pace: String?) {
                self.remainingKilograms = remainingKilograms
                self.remainingDays = remainingDays
                self.pace = pace
            }

            init?(goal: Goal, today: CalendarDay, records: GoalRecords) {
                guard let weightChange = goal.direction.weightChange else { return nil }
                remainingKilograms =
                    if case .weightChange(let tenths, _) = GoalProgress(
                        goal: goal, today: today, weightTrend: records.weightTrend)
                    {
                        "あと \(GoalText.kilograms(tenths: tenths))"
                    } else { nil }
                remainingDays = "あと \(max(today.distance(to: weightChange.deadlineDay) + 1, 0)) 日"
                pace =
                    goal.rest(on: today) == nil
                    ? Pace(
                        judgedDay: today, goal: goal, achievedDay: goal.achievement?.achievedDay,
                        weightTrend: records.weightTrend,
                        weightRecordDays: records.weightRecords.map(\.day)
                    ).flatMap(Self.paceText)
                    : "休み中は、間に合うかどうかを見ません"
            }

            private static func paceText(_ pace: Pace) -> String? {
                switch pace {
                case .onTrack(let actual, _):
                    "\(GoalText.signedKilograms(tenths: actual))／週・間に合うペースです"
                case .behind(let shortfall, let actual, _):
                    "\(GoalText.signedKilograms(tenths: actual))／週・このままだと期限に \(GoalText.kilograms(tenths: shortfall)) 届きません"
                case .inconclusive, .pending, .unavailable, .maintenance: nil
                }
            }
        }
    }

    public struct PastGoal: Hashable, Sendable {
        public let goal: Goal
        public let lastDay: CalendarDay
        public let endWeightKilograms: Double?

        init?(goal: Goal, records: GoalRecords) {
            guard let closure = goal.closure, closure.endedDay > goal.startedDay else { return nil }
            self.goal = goal
            if let weightChange = goal.direction.weightChange,
                closure.endedDay >= weightChange.deadlineDay
            {
                lastDay = weightChange.deadlineDay
                endWeightKilograms =
                    DeadlineResult(goal: goal, records: records)?
                    .deadlineWeightTrendKilograms
            } else {
                lastDay = closure.endedDay.advanced(by: -1)
                endWeightKilograms = records.trendKilograms(onOrBefore: closure.endedDay)
            }
        }

        public var summary: String {
            "\(GoalText.directionName(goal.direction)) \(GoalText.dayRange(goal.startedDay, lastDay))"
        }

        public var weightsText: String? {
            endWeightKilograms.map {
                GoalText.kilogramsChange(from: goal.startingWeightTrendKilograms, to: $0)
            }
        }
    }
}
