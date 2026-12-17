#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: WeeklyReviewScreen.Sample.allCases) { sample in
        NavigationStack {
            WeeklyReviewScreen(
                monday: sample.monday, entry: .weeklyReviewCard, recap: sample.recap(monday:),
                capture: { _ in }, openWeightScreen: { _ in }, returnToTimeline: { _ in })
        }
    }

    extension WeeklyReviewScreen {
        fileprivate enum Sample: CaseIterable {
            case reviewedFirstWeek
            case deferred
            case inProgress
            case unavailable

            var monday: CalendarDay {
                switch self {
                case .reviewedFirstWeek, .deferred, .unavailable:
                    Goal.sampleWeeklyReviewed.startedDay.startOfWeek
                case .inProgress: WeeklyReview.sampleMonday
                }
            }

            func recap(monday: CalendarDay) -> WeekRecap? {
                let goals: [Goal] = self == .unavailable ? [] : [.sampleWeeklyReviewed]
                return WeekRecap(
                    weekOf: monday, today: .sampleToday,
                    records: GoalRecords(
                        goals: goals, dailyGuides: [.sampleFirst, .sampleReviewed],
                        expenditureEstimates: [.sampleFirst, .sampleReviewed],
                        weeklyReviews: [review], weightTrend: .sampleWeeklyReviewed,
                        weightRecords: WeightRecord.sampleWeeklyReviewedWeek),
                    meals: MealCard.sampleWeeklyReviewedWeek)
            }

            private var review: WeeklyReview {
                switch self {
                case .reviewedFirstWeek, .inProgress, .unavailable: .sampleReviewed
                case .deferred: .sampleDeferred
                }
            }
        }
    }
#endif
