#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: EatenSheet.Sample.allCases) { sample in
        let snapshot = sample.snapshot
        EatenSheet(
            timeline: snapshot.timeline!, today: .sampleToday, pastMonths: snapshot.pastMonths,
            intake: snapshot.todayIntake(adding: []), twoWeekSummary: snapshot.twoWeekSummary,
            daySummary: { day in
                DaySummaryScreen(
                    timeline: snapshot.timeline!, day: day, weightRecords: snapshot.weightRecords,
                    weightTrend: nil, goalRecords: snapshot.goalRecords, today: .sampleToday,
                    startGoalSetup: nil, weekRecapTitle: { _ in nil }, openWeightScreen: { _ in },
                    openGoalScreen: {}, openWeeklyReview: { _ in }, openNextGoal: { _ in },
                    onSeeOnTimeline: { _ in })
            })
    }

    extension EatenSheet {
        enum Sample: CaseIterable {
            case secondDay
            case twoWeeks
            case withoutGoal

            var snapshot: TimelineSnapshot {
                TimelineSnapshot(
                    weightRecords: Self.weightRecords, weightTrend: nil,
                    initialPull: .completed(
                        startedDay: self == .secondDay
                            ? CalendarDay.sampleToday.advanced(by: -1) : Self.startedDay),
                    rejectedLines: [], meals: Self.meals, usualDishes: nil, notices: [],
                    usualWeighingTime: nil, goals: goals,
                    dailyGuides: goals.map { .sample(for: $0) }, weeklyReviews: [],
                    expenditureEstimates: [], subscriptionStatus: nil, undelivered: .none,
                    conversation: .none, mealFeedbacks: [], showsMealFeedback: nil,
                    amountQuestions: [], missingMealQuestions: [], personalNoteReadings: [],
                    personalNotes: [], remembering: RememberingSetting(nil), reminderGuides: [],
                    today: .sampleToday, now: DeviceClock.live.now(),
                    timeZone: DeviceClock.live.timeZone())
            }

            private var goals: [Goal] {
                switch self {
                case .withoutGoal: []
                case .secondDay, .twoWeeks: [.sampleLosing(startedOn: Self.startedDay)]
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
