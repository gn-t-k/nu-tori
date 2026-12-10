public import Foundation

public struct Goal: Hashable, Sendable {
    public let id: UUID
    public let startedDay: CalendarDay
    public let startingWeightTrendKilograms: Double
    public let targetWeightKilograms: Double
    public let decidedAt: Date
    public let timeZone: TimeZone
    public let direction: Direction
    public let achievement: Achievement?
    public let deadlineConfirmation: DeadlineConfirmation?
    public let closure: Closure?

    public init(
        id: UUID,
        startedDay: CalendarDay,
        startingWeightTrendKilograms: Double,
        targetWeightKilograms: Double,
        decidedAt: Date,
        timeZone: TimeZone,
        direction: Direction,
        achievement: Achievement?,
        deadlineConfirmation: DeadlineConfirmation?,
        closure: Closure?
    ) {
        self.id = id
        self.startedDay = startedDay
        self.startingWeightTrendKilograms = startingWeightTrendKilograms
        self.targetWeightKilograms = targetWeightKilograms
        self.decidedAt = decidedAt
        self.timeZone = timeZone
        self.direction = direction
        self.achievement = achievement
        self.deadlineConfirmation = deadlineConfirmation
        self.closure = closure
    }

    public enum Direction: Hashable, Sendable {
        case lose(WeightChange)
        case gain(WeightChange)
        case maintain

        public var weightChange: WeightChange? {
            switch self {
            case .lose(let weightChange), .gain(let weightChange): weightChange
            case .maintain: nil
            }
        }
    }

    public struct WeightChange: Hashable, Sendable {
        public let deadlineDay: CalendarDay
        public let pacePlan: PacePlan

        public init(deadlineDay: CalendarDay, pacePlan: PacePlan) {
            self.deadlineDay = deadlineDay
            self.pacePlan = pacePlan
        }
    }

    public enum PacePlan: Hashable, Sendable {
        case gentle
        case standard
        case hard
        case custom
    }

    public struct Achievement: Hashable, Sendable {
        public let achievedDay: CalendarDay
        public let judgedAt: Date
        public let timeZone: TimeZone

        public init(achievedDay: CalendarDay, judgedAt: Date, timeZone: TimeZone) {
            self.achievedDay = achievedDay
            self.judgedAt = judgedAt
            self.timeZone = timeZone
        }
    }

    public struct DeadlineConfirmation: Hashable, Sendable {
        public let deadlineWeightTrendKilograms: Double
        public let confirmedAt: Date
        public let timeZone: TimeZone

        public init(deadlineWeightTrendKilograms: Double, confirmedAt: Date, timeZone: TimeZone) {
            self.deadlineWeightTrendKilograms = deadlineWeightTrendKilograms
            self.confirmedAt = confirmedAt
            self.timeZone = timeZone
        }
    }

    public struct Closure: Hashable, Sendable {
        public let endedDay: CalendarDay
        public let nextGoalId: UUID
        public let endReason: EndReason

        public init(endedDay: CalendarDay, nextGoalId: UUID, endReason: EndReason) {
            self.endedDay = endedDay
            self.nextGoalId = nextGoalId
            self.endReason = endReason
        }
    }

    public enum EndReason: Hashable, Sendable {
        case switched
        case movedToMaintenance
    }
}

extension Goal {
    func goalMovedToMaintenance(from goals: [Goal]) -> Goal? {
        goals.first {
            $0.closure?.nextGoalId == id && $0.closure?.endReason == .movedToMaintenance
        }
    }
}
