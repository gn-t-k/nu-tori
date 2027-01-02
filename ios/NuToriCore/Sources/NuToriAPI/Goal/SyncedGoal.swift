public import Foundation

public struct SyncedGoal: Sendable, Equatable {
    public let id: UUID
    public let startedOn: String
    public let startingWeightTrendKilograms: Double
    public let targetWeightKilograms: Double
    public let decidedAt: Date
    public let timeZone: TimeZone
    public let direction: Direction
    public let achievement: Achievement?
    public let deadlineConfirmation: DeadlineConfirmation?
    public let closure: Closure?
    public let rests: [Rest]

    public init(
        id: UUID,
        startedOn: String,
        startingWeightTrendKilograms: Double,
        targetWeightKilograms: Double,
        decidedAt: Date,
        timeZone: TimeZone,
        direction: Direction,
        achievement: Achievement?,
        deadlineConfirmation: DeadlineConfirmation?,
        closure: Closure?,
        rests: [Rest] = []
    ) {
        self.id = id
        self.startedOn = startedOn
        self.startingWeightTrendKilograms = startingWeightTrendKilograms
        self.targetWeightKilograms = targetWeightKilograms
        self.decidedAt = decidedAt
        self.timeZone = timeZone
        self.direction = direction
        self.achievement = achievement
        self.deadlineConfirmation = deadlineConfirmation
        self.closure = closure
        self.rests = rests
    }

    public enum Direction: Sendable, Equatable {
        case lose(WeightChange)
        case gain(WeightChange)
        case maintain

        public var serverName: String {
            switch self {
            case .lose: "lose"
            case .gain: "gain"
            case .maintain: "maintain"
            }
        }

        public var weightChange: WeightChange? {
            switch self {
            case .lose(let weightChange), .gain(let weightChange): weightChange
            case .maintain: nil
            }
        }

        init?(serverName: String, weightChange: WeightChange?) {
            switch serverName {
            case "lose":
                guard let weightChange else { return nil }
                self = .lose(weightChange)
            case "gain":
                guard let weightChange else { return nil }
                self = .gain(weightChange)
            case "maintain":
                self = .maintain
            // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
            default:
                return nil
            }
        }
    }

    public struct WeightChange: Sendable, Equatable {
        public let deadlineOn: String
        public let pacePlan: PacePlan

        public init(deadlineOn: String, pacePlan: PacePlan) {
            self.deadlineOn = deadlineOn
            self.pacePlan = pacePlan
        }
    }

    public enum PacePlan: String, Sendable, Equatable {
        case gentle
        case standard
        case hard
        case custom
    }

    public struct Achievement: Sendable, Equatable {
        public let achievedOn: String
        public let judgedAt: Date
        public let timeZone: TimeZone

        public init(achievedOn: String, judgedAt: Date, timeZone: TimeZone) {
            self.achievedOn = achievedOn
            self.judgedAt = judgedAt
            self.timeZone = timeZone
        }
    }

    public struct DeadlineConfirmation: Sendable, Equatable {
        public let deadlineWeightTrendKilograms: Double
        public let confirmedAt: Date
        public let timeZone: TimeZone

        public init(deadlineWeightTrendKilograms: Double, confirmedAt: Date, timeZone: TimeZone) {
            self.deadlineWeightTrendKilograms = deadlineWeightTrendKilograms
            self.confirmedAt = confirmedAt
            self.timeZone = timeZone
        }
    }

    public struct Closure: Sendable, Equatable {
        public let endedOn: String
        public let nextGoalId: UUID
        public let endReason: EndReason

        public init(endedOn: String, nextGoalId: UUID, endReason: EndReason) {
            self.endedOn = endedOn
            self.nextGoalId = nextGoalId
            self.endReason = endReason
        }
    }

    public struct Rest: Sendable, Equatable {
        public let id: UUID
        public let startedOn: String
        public let resumesOn: String
        public let dailyGuide: DailyGuidePlan

        public init(id: UUID, startedOn: String, resumesOn: String, dailyGuide: DailyGuidePlan) {
            self.id = id
            self.startedOn = startedOn
            self.resumesOn = resumesOn
            self.dailyGuide = dailyGuide
        }
    }

    public enum EndReason: String, Sendable, Equatable {
        case switched
        case movedToMaintenance = "moved_to_maintenance"
    }
}
