import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedWeeklyReview {
    @Attribute(.unique) var reviewId: UUID
    var effectiveDay: String
    var reviewedAt: Date
    var timeZoneIdentifier: String
    var expenditureEstimateId: UUID?
    var dailyGuideId: UUID?
    var mainReason: String?
    var deferralReason: String?
    var goalId: UUID?

    init(_ review: WeeklyReview) {
        reviewId = review.id
        effectiveDay = ""
        reviewedAt = .distantPast
        timeZoneIdentifier = ""
        apply(review)
    }

    func apply(_ review: WeeklyReview) {
        let stored = Stored(review.outcome)
        effectiveDay = review.effectiveDay.yearMonthDay
        reviewedAt = review.reviewedAt
        timeZoneIdentifier = review.timeZone.identifier
        expenditureEstimateId = stored.expenditureEstimateId
        dailyGuideId = stored.dailyGuideId
        mainReason = stored.mainReason
        deferralReason = stored.deferralReason
        goalId = stored.goalId
    }

    func weeklyReview() -> WeeklyReview? {
        guard let effectiveDay = CalendarDay(yearMonthDay: effectiveDay),
            let timeZone = TimeZone(identifier: timeZoneIdentifier),
            let outcome = outcome()
        else { return nil }
        return WeeklyReview(
            id: reviewId, effectiveDay: effectiveDay, reviewedAt: reviewedAt, timeZone: timeZone,
            outcome: outcome)
    }

    private func outcome() -> WeeklyReview.Outcome? {
        if let expenditureEstimateId, let dailyGuideId, let mainReason, deferralReason == nil,
            goalId == nil
        {
            let reason: WeeklyReview.MainReason? =
                switch mainReason {
                case "expenditure_change": .expenditureChange
                case "balance_change": .balanceChange
                // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
                default: nil
                }
            return reason.map {
                .reviewed(
                    expenditureEstimateId: expenditureEstimateId, dailyGuideId: dailyGuideId,
                    mainReason: $0)
            }
        }
        if let deferralReason, let goalId, expenditureEstimateId == nil, dailyGuideId == nil,
            mainReason == nil
        {
            let reason: WeeklyReview.DeferralReason? =
                switch deferralReason {
                case "within_first_week": .withinFirstWeek
                case "no_weight": .noWeight
                case "few_meal_records": .fewMealRecords
                case "goal_rest": .goalRest
                // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
                default: nil
                }
            return reason.map { .deferred(reason: $0, goalId: goalId) }
        }
        return nil
    }

    private struct Stored {
        var expenditureEstimateId: UUID?
        var dailyGuideId: UUID?
        var mainReason: String?
        var deferralReason: String?
        var goalId: UUID?

        init(_ outcome: WeeklyReview.Outcome) {
            switch outcome {
            case .reviewed(let estimateId, let guideId, let reason):
                expenditureEstimateId = estimateId
                dailyGuideId = guideId
                mainReason =
                    switch reason {
                    case .expenditureChange: "expenditure_change"
                    case .balanceChange: "balance_change"
                    }
            case .deferred(let reason, let deferredGoalId):
                deferralReason =
                    switch reason {
                    case .withinFirstWeek: "within_first_week"
                    case .noWeight: "no_weight"
                    case .fewMealRecords: "few_meal_records"
                    case .goalRest: "goal_rest"
                    }
                goalId = deferredGoalId
            }
        }
    }
}
