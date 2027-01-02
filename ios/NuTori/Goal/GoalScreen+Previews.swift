#if DEBUG
    import Foundation
    import NuToriAPI
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: GoalScreen.Sample.allCases) { sample in
        NavigationStack {
            GoalScreen(
                overview: sample.overview, entry: .goalLink, goalSetupFlow: .notStarted,
                ease: .sample(), timeZone: DeviceClock.live.timeZone,
                recapTitle: { _ in "9月14日〜20日" },
                capture: { _ in }, openGoalSetup: { _ in }, openEase: {},
                openWeeklyReview: { _ in },
                openWeightScreen: {})
        }
    }

    extension GoalScreen {
        fileprivate enum Sample: CaseIterable {
            case inProgressBars
            case inProgressDrawn
            case resting
            case achieved

            var overview: GoalOverview? {
                let goal = Goal.sampleWeeklyReviewed
                let monday = WeeklyReview.sampleMonday
                switch self {
                case .inProgressBars:
                    return overview(
                        goal: goal, guides: [DailyGuide.sampleFirst, .sampleReviewed],
                        estimates: [ExpenditureEstimate.sampleFirst, .sampleReviewed],
                        reviews: [WeeklyReview.sampleReviewed])
                case .inProgressDrawn:
                    let later = (1...3).map { week in
                        let weekMonday = monday.advanced(by: 7 * week)
                        let estimate = ExpenditureEstimate(
                            id: UUID(), effectiveDay: weekMonday,
                            expenditureKilocalories: 2140 - week * 20,
                            estimatedAt: goal.decidedAt, initialSource: nil)
                        let guide = DailyGuide(
                            id: UUID(), goalId: goal.id, expenditureEstimateId: estimate.id,
                            effectiveDay: weekMonday, energyKilocalories: 1850 - week * 15,
                            proteinGrams: 130, fatGrams: 50, carbohydrateGrams: 215,
                            limitHits: [])
                        return (estimate, guide)
                    }
                    let deferred = WeeklyReview(
                        id: UUID(), effectiveDay: monday.advanced(by: 28),
                        reviewedAt: goal.decidedAt, timeZone: goal.timeZone,
                        outcome: .deferred(reason: .fewMealRecords, goalId: goal.id))
                    return overview(
                        goal: goal,
                        guides: [DailyGuide.sampleFirst, .sampleReviewed] + later.map(\.1),
                        estimates: [ExpenditureEstimate.sampleFirst, .sampleReviewed]
                            + later.map(\.0),
                        reviews: [WeeklyReview.sampleReviewed, deferred],
                        today: monday.advanced(by: 30))
                case .resting:
                    let resting = Goal(
                        id: goal.id, startedDay: goal.startedDay,
                        startingWeightTrendKilograms: goal.startingWeightTrendKilograms,
                        targetWeightKilograms: goal.targetWeightKilograms,
                        decidedAt: goal.decidedAt, timeZone: goal.timeZone,
                        direction: goal.direction, achievement: nil, deadlineConfirmation: nil,
                        closure: nil,
                        rests: [
                            Goal.Rest(
                                id: UUID(), startedDay: .sampleToday,
                                resumesDay: CalendarDay.sampleToday.advanced(by: 7),
                                dailyGuide: DailyGuidePlan(
                                    energyKilocalories: 2200, proteinGrams: 112, fatGrams: 61,
                                    carbohydrateGrams: 300))
                        ])
                    return overview(
                        goal: resting, guides: [DailyGuide.sampleFirst, .sampleReviewed],
                        estimates: [ExpenditureEstimate.sampleFirst, .sampleReviewed],
                        reviews: [WeeklyReview.sampleReviewed])
                case .achieved:
                    let achieved = Goal(
                        id: goal.id, startedDay: goal.startedDay,
                        startingWeightTrendKilograms: goal.startingWeightTrendKilograms,
                        targetWeightKilograms: goal.targetWeightKilograms,
                        decidedAt: goal.decidedAt, timeZone: goal.timeZone,
                        direction: goal.direction,
                        achievement: Goal.Achievement(
                            achievedDay: .sampleToday, judgedAt: goal.decidedAt,
                            timeZone: goal.timeZone),
                        deadlineConfirmation: nil, closure: nil)
                    return overview(
                        goal: achieved, guides: [DailyGuide.sampleFirst, .sampleReviewed],
                        estimates: [ExpenditureEstimate.sampleFirst, .sampleReviewed],
                        reviews: [WeeklyReview.sampleReviewed])
                }
            }

            private func overview(
                goal: Goal, guides: [DailyGuide], estimates: [ExpenditureEstimate],
                reviews: [WeeklyReview], today: CalendarDay = .sampleToday
            ) -> GoalOverview? {
                GoalOverview(
                    today: today,
                    records: GoalRecords(
                        goals: [goal], dailyGuides: guides, expenditureEstimates: estimates,
                        weeklyReviews: reviews,
                        weightTrend: .sampleWeeklyReviewed,
                        weightRecords: WeightRecord.sampleWeeklyReviewedWeek))
            }
        }
    }
#endif
