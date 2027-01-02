public import Foundation

public struct SyncedWeeklyReview: Sendable, Equatable {
    public let id: UUID
    public let effectiveOn: String
    public let reviewedAt: Date
    public let timeZone: TimeZone
    public let outcome: Outcome

    public init(
        id: UUID, effectiveOn: String, reviewedAt: Date, timeZone: TimeZone, outcome: Outcome
    ) {
        self.id = id
        self.effectiveOn = effectiveOn
        self.reviewedAt = reviewedAt
        self.timeZone = timeZone
        self.outcome = outcome
    }

    public enum Outcome: Sendable, Equatable {
        case reviewed(expenditureEstimateId: UUID, dailyGuideId: UUID, mainReason: MainReason)
        case deferred(reason: DeferralReason, goalId: UUID)
    }

    public enum MainReason: String, Sendable, Equatable {
        case expenditureChange = "expenditure_change"
        case balanceChange = "balance_change"
    }

    public enum DeferralReason: String, Sendable, Equatable {
        case withinFirstWeek = "within_first_week"
        case noWeight = "no_weight"
        case fewMealRecords = "few_meal_records"
        case goalRest = "goal_rest"
    }
}
