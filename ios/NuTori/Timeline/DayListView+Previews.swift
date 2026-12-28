#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: DayListView.Sample.allCases) { sample in
        DayListView(
            days: sample.timeline.days, today: .sampleToday, shownDay: sample.shownDay,
            choose: { _ in })
    }

    extension DayListView {
        fileprivate enum Sample: CaseIterable {
            case firstDay
            case showingToday
            case showingPastDay
            case withoutGoal

            var shownDay: CalendarDay {
                switch self {
                case .firstDay, .showingToday, .withoutGoal: .sampleToday
                case .showingPastDay: Self.startedDay.advanced(by: 2)
                }
            }

            var timeline: Timeline {
                Timeline(
                    input: Timeline.Input(
                        goalRecords: GoalRecords(
                            goals: goals, dailyGuides: goals.map { .sample(for: $0) },
                            expenditureEstimates: [], weeklyReviews: [], weightTrend: nil,
                            weightRecords: Self.weightRecords),
                        rejectedLines: [], meals: Self.meals, notices: [],
                        usualWeighingTime: nil, undelivered: .none, conversation: .none,
                        subscriptionNotices: []),
                    firstDay: self == .firstDay ? .sampleToday : Self.startedDay,
                    today: .sampleToday)
            }

            private var goals: [Goal] {
                switch self {
                case .firstDay, .withoutGoal: []
                case .showingToday, .showingPastDay: [.sampleLosing(startedOn: Self.startedDay)]
                }
            }

            private static let startedDay = CalendarDay.sampleToday.advanced(by: -13)

            private static let meals: [MealCard] =
                [-13, -12, -11, -10, -8, -7, -6, -5, -3, -1].flatMap { offset -> [MealCard] in
                    let day = CalendarDay.sampleToday.advanced(by: offset)
                    let lunch = MealCard.sampleEstimated(.sample(on: day, at: 12, 10))
                    let dinner = MealCard.sampleEstimated(.sample(on: day, at: 19, 30))
                    return offset.isMultiple(of: 2)
                        ? [lunch, dinner]
                        : [.sampleEstimated(.sample(on: day, at: 7, 40)), lunch, dinner]
                } + [
                    MealCard(
                        meal: .sample(on: CalendarDay.sampleToday.advanced(by: -2), at: 12, 10),
                        status: .estimating, recordedOnThisDevice: true),
                    .sampleEstimated(.sample(on: .sampleToday, at: 7, 40)),
                ]

            private static let weightRecords: [WeightRecord] = [-13, -12, -10, -9, -6, -3, -1, 0]
                .map { offset in
                    .sample(
                        72.4 + 0.1 * Double(-offset),
                        on: CalendarDay.sampleToday.advanced(by: offset),
                        at: 7, 5, from: .manual)
                }
        }
    }
#endif
