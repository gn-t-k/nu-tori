#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: WeeklyReviewCardView.Sample.allCases) { sample in
        if let card = sample.card {
            WeeklyReviewCardView(card: card, open: {})
                .padding()
                .background(Color(.systemGroupedBackground))
        }
    }

    extension WeeklyReviewCardView {
        fileprivate enum Sample: CaseIterable {
            case reviewed
            case deferred

            var card: WeeklyReviewCard? {
                let timeline = Timeline(
                    input: Timeline.Input(
                        goalRecords: GoalRecords(
                            goals: [.sampleWeeklyReviewed],
                            dailyGuides: [.sampleFirst, .sampleReviewed],
                            expenditureEstimates: [.sampleFirst, .sampleReviewed],
                            weeklyReviews: [review], weightTrend: .sampleWeeklyReviewed,
                            weightRecords: WeightRecord.sampleWeeklyReviewedWeek),
                        rejectedLines: [], meals: MealCard.sampleWeeklyReviewedWeek, notices: [],
                        usualWeighingTime: nil,
                        undelivered: .none, conversation: .none, subscriptionNotices: [],
                        mealReminderGuide: nil),
                    firstDay: Goal.sampleWeeklyReviewed.startedDay, today: .sampleToday)
                return timeline.days.lazy.flatMap(\.items).compactMap { item in
                    if case .weeklyReviewCard(let card) = item { card } else { nil }
                }.first
            }

            private var review: WeeklyReview {
                switch self {
                case .reviewed: .sampleReviewed
                case .deferred: .sampleDeferred
                }
            }
        }
    }
#endif
