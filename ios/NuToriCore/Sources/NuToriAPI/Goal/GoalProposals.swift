public struct GoalProposals: Sendable, Equatable {
    public let startedOn: String
    public let expenditureKilocalories: Int
    public let expenditureSource: ExpenditureSource
    public let startingWeightTrendKilograms: Double
    public let lastWeightRecordedOn: String
    public let plan: Plan

    public init(
        startedOn: String,
        expenditureKilocalories: Int,
        expenditureSource: ExpenditureSource,
        startingWeightTrendKilograms: Double,
        lastWeightRecordedOn: String,
        plan: Plan
    ) {
        self.startedOn = startedOn
        self.expenditureKilocalories = expenditureKilocalories
        self.expenditureSource = expenditureSource
        self.startingWeightTrendKilograms = startingWeightTrendKilograms
        self.lastWeightRecordedOn = lastWeightRecordedOn
        self.plan = plan
    }

    public enum ExpenditureSource: Sendable, Equatable {
        case backCalculated
        case formula
        case current
    }

    public enum Plan: Sendable, Equatable {
        case weightChange(WeightChange)
        case maintenance(Maintenance)
    }

    public struct WeightChange: Sendable, Equatable {
        public let direction: Direction
        public let deadlineOn: String
        public let proposals: [Proposal]
        public let acceptedTargetWeightRange: AcceptedTargetWeightRange?

        public init(
            direction: Direction,
            deadlineOn: String,
            proposals: [Proposal],
            acceptedTargetWeightRange: AcceptedTargetWeightRange?
        ) {
            self.direction = direction
            self.deadlineOn = deadlineOn
            self.proposals = proposals
            self.acceptedTargetWeightRange = acceptedTargetWeightRange
        }

        public var offeredProposals: [OfferedProposal] {
            proposals.compactMap {
                switch $0 {
                case .offered(let offered): offered
                case .unavailable: nil
                }
            }
        }
    }

    public enum Direction: Sendable, Equatable {
        case lose
        case gain
    }

    public enum Pace: String, Sendable, Equatable, CaseIterable {
        case gentle
        case standard
        case hard
    }

    public enum Proposal: Sendable, Equatable {
        case offered(OfferedProposal)
        case unavailable(pace: Pace, reason: UnavailableReason)

        public var pace: Pace {
            switch self {
            case .offered(let offered): offered.pace
            case .unavailable(let pace, _): pace
            }
        }
    }

    public struct OfferedProposal: Sendable, Equatable {
        public let pace: Pace
        public let targetWeightKilograms: Double
        public let dailyGuide: DailyGuidePlan
        public let difficulty: Pace
        public let dailyGuideDifferenceKilocalories: Int

        public init(
            pace: Pace,
            targetWeightKilograms: Double,
            dailyGuide: DailyGuidePlan,
            difficulty: Pace,
            dailyGuideDifferenceKilocalories: Int
        ) {
            self.pace = pace
            self.targetWeightKilograms = targetWeightKilograms
            self.dailyGuide = dailyGuide
            self.difficulty = difficulty
            self.dailyGuideDifferenceKilocalories = dailyGuideDifferenceKilocalories
        }
    }

    public enum UnavailableReason: Sendable, Equatable {
        case dailyGuideBelowMinimum
        case unknown(String)

        var serverName: String {
            switch self {
            case .dailyGuideBelowMinimum: "daily_guide_below_minimum"
            case .unknown(let name): name
            }
        }

        init(serverName: String) {
            switch serverName {
            case "daily_guide_below_minimum": self = .dailyGuideBelowMinimum
            // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
            default: self = .unknown(serverName)
            }
        }
    }

    public struct AcceptedTargetWeightRange: Sendable, Equatable {
        public let minimumKilograms: Double
        public let maximumKilograms: Double
        public let fastestEndReason: TargetWeightLimitReason

        public init(
            minimumKilograms: Double,
            maximumKilograms: Double,
            fastestEndReason: TargetWeightLimitReason
        ) {
            self.minimumKilograms = minimumKilograms
            self.maximumKilograms = maximumKilograms
            self.fastestEndReason = fastestEndReason
        }
    }

    public struct Maintenance: Sendable, Equatable {
        public let targetWeightKilograms: Double
        public let dailyGuide: DailyGuidePlan

        public init(targetWeightKilograms: Double, dailyGuide: DailyGuidePlan) {
            self.targetWeightKilograms = targetWeightKilograms
            self.dailyGuide = dailyGuide
        }
    }
}
