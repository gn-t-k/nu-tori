public import Foundation

public struct WeeklyReview: Hashable, Sendable {
    public let id: UUID
    public let effectiveDay: CalendarDay
    public let reviewedAt: Date
    public let timeZone: TimeZone
    public let outcome: Outcome

    // 見直すのに要る、食事を記録した日の数。これより少ない週は見送る。文に出すだけで判定には使わない。正本はサーバーの `minimumMealDays`（`judge-review-week.ts`）
    static let minimumMealDayCount = 4

    public init(
        id: UUID, effectiveDay: CalendarDay, reviewedAt: Date, timeZone: TimeZone,
        outcome: Outcome
    ) {
        self.id = id
        self.effectiveDay = effectiveDay
        self.reviewedAt = reviewedAt
        self.timeZone = timeZone
        self.outcome = outcome
    }

    public enum Outcome: Hashable, Sendable {
        case reviewed(expenditureEstimateId: UUID, dailyGuideId: UUID, mainReason: MainReason)
        case deferred(reason: DeferralReason, goalId: UUID)
    }

    public enum MainReason: Hashable, Sendable {
        case expenditureChange
        case balanceChange
    }

    public enum DeferralReason: Hashable, Sendable {
        case withinFirstWeek
        case noWeight
        case fewMealRecords
        case goalRest
    }
}
