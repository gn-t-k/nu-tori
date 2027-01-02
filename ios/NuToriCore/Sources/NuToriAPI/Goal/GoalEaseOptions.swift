public struct GoalEaseOptions: Sendable, Equatable {
    public let startedOn: String
    public let currentGoal: CurrentGoal?
    public let rests: [Rest]
    public let slowerPace: SlowerPace?

    public init(
        startedOn: String, currentGoal: CurrentGoal?, rests: [Rest], slowerPace: SlowerPace?
    ) {
        self.startedOn = startedOn
        self.currentGoal = currentGoal
        self.rests = rests
        self.slowerPace = slowerPace
    }

    public struct CurrentGoal: Sendable, Equatable {
        public let direction: GoalProposals.Direction
        public let targetWeightKilograms: Double
        public let deadlineOn: String
        public let dailyGuide: DailyGuidePlan

        public init(
            direction: GoalProposals.Direction, targetWeightKilograms: Double, deadlineOn: String,
            dailyGuide: DailyGuidePlan
        ) {
            self.direction = direction
            self.targetWeightKilograms = targetWeightKilograms
            self.deadlineOn = deadlineOn
            self.dailyGuide = dailyGuide
        }
    }

    public struct Rest: Sendable, Equatable {
        public let days: Int
        public let resumesOn: String
        public let deadlineOn: String
        public let dailyGuide: DailyGuidePlan

        public init(days: Int, resumesOn: String, deadlineOn: String, dailyGuide: DailyGuidePlan) {
            self.days = days
            self.resumesOn = resumesOn
            self.deadlineOn = deadlineOn
            self.dailyGuide = dailyGuide
        }
    }

    public struct SlowerPace: Sendable, Equatable {
        public let targetWeightKilograms: Double
        public let deadlineOn: String
        public let dailyGuide: DailyGuidePlan

        public init(targetWeightKilograms: Double, deadlineOn: String, dailyGuide: DailyGuidePlan) {
            self.targetWeightKilograms = targetWeightKilograms
            self.deadlineOn = deadlineOn
            self.dailyGuide = dailyGuide
        }
    }
}

public enum GoalRestStart: Sendable, Equatable {
    case decided([SyncChange])
    case recalculated(GoalEaseOptions)
}
