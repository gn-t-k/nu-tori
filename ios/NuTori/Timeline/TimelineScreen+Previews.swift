#if DEBUG
    import NuToriAPI
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: TimelineScreen.Sample.allCases) { sample in
        TimelineScreen(
            snapshot: TimelineSnapshot(
                weightRecords: sample.records,
                weightTrend: sample.weightTrend,
                initialPull: sample.initialPull,
                rejectedLines: sample.rejectedLines,
                meals: sample.meals,
                usualDishes: nil,
                notices: sample.notices,
                usualWeighingTime: nil,
                goals: sample.goals,
                dailyGuides: sample.dailyGuides,
                weeklyReviews: sample.weeklyReviews,
                expenditureEstimates: sample.expenditureEstimates,
                subscriptionStatus: sample.subscriptionStatus,
                undelivered: sample.undeliveredRecords,
                conversation: sample.conversation,
                mealFeedbacks: sample.mealFeedbacks,
                showsMealFeedback: nil,
                amountQuestions: [],
                missingMealQuestions: sample.missingMealQuestions,
                personalNoteReadings: [],
                personalNotes: [],
                remembering: RememberingSetting(nil),
                reminderGuides: [],
                today: .sampleToday,
                now: DeviceClock.live.now(),
                timeZone: DeviceClock.live.timeZone()),
            now: DeviceClock.live.now,
            timeZone: DeviceClock.live.timeZone,
            capture: { _ in },
            reminderLanding: nil,
            noteReminderLanded: {},
            quickStart: nil,
            noteQuickStarted: {},
            requestNotificationPermission: {},
            prepareWeightEntry: {},
            performEdit: { _ in .unwritten },
            accountActions: .noop,
            paywallActions: .noop,
            mealActions: .noop,
            composerDraft: .sampleEmpty(),
            goalSetupFlow: .notStarted,
            goalScreenGoalSetupFlow: .notStarted,
            goalEase: .sample(),
            openGoalSetupFlow: { _, _ in }
        )
    }

    extension TimelineScreen {
        fileprivate enum Sample: CaseIterable {
            case loading
            case firstDay
            case unrecordedToday
            case earlierDaysAwaited
            case recordedToday
            case startedDayUndecided
            case rejected
            case meals
            case goalDecided
            case awaitingNotice
            case answeredNotice
            case undelivered
            case writtenMeals
            case weeklyReviewed
            case subscriptionExpired
            case mealFeedback

            var missingMealQuestions: [MissingMealQuestion] {
                switch self {
                case .weeklyReviewed:
                    weeklyReviews.map(\.effectiveDay).max().map {
                        [.sample(.lunch, askedDay: $0, answer: nil)]
                    } ?? []
                case .loading, .firstDay, .unrecordedToday, .earlierDaysAwaited, .recordedToday,
                    .startedDayUndecided,
                    .rejected, .meals, .goalDecided, .awaitingNotice, .answeredNotice,
                    .undelivered, .writtenMeals, .subscriptionExpired, .mealFeedback:
                    []
                }
            }

            var subscriptionStatus: SubscriptionStatus? {
                switch self {
                case .subscriptionExpired:
                    .regular(
                        freeTrial: .available(lastDay: CalendarDay.sampleToday.advanced(by: -1)),
                        subscription: .none)
                case .loading, .firstDay, .unrecordedToday, .earlierDaysAwaited, .recordedToday,
                    .startedDayUndecided,
                    .rejected, .meals, .goalDecided, .awaitingNotice, .answeredNotice,
                    .undelivered, .writtenMeals, .weeklyReviewed, .mealFeedback:
                    nil
                }
            }

            var weightTrend: WeightTrend? {
                self == .weeklyReviewed ? WeightTrend.sampleWeeklyReviewed : nil
            }

            var weeklyReviews: [WeeklyReview] {
                self == .weeklyReviewed ? [WeeklyReview.sampleReviewed] : []
            }

            var expenditureEstimates: [ExpenditureEstimate] {
                self == .weeklyReviewed
                    ? [
                        ExpenditureEstimate.sampleFirst, ExpenditureEstimate.sampleReviewed,
                    ] : []
            }

            var initialPull: TimelineSnapshot.InitialPull {
                switch self {
                case .loading: .inProgress
                case .earlierDaysAwaited:
                    .recentDays(
                        completeFrom: CalendarDay.sampleToday.advanced(by: -1),
                        startedDay: Self.startedDay)
                case .firstDay: .completed(startedDay: .sampleToday)
                case .unrecordedToday, .recordedToday, .rejected, .meals, .goalDecided,
                    .awaitingNotice,
                    .answeredNotice, .undelivered, .writtenMeals, .subscriptionExpired,
                    .mealFeedback:
                    .completed(startedDay: Self.startedDay)
                case .startedDayUndecided: .completed(startedDay: nil)
                case .weeklyReviewed:
                    .completed(startedDay: Goal.sampleWeeklyReviewed.startedDay)
                }
            }

            var records: [WeightRecord] {
                switch self {
                case .loading, .firstDay: []
                case .unrecordedToday, .earlierDaysAwaited, .startedDayUndecided, .awaitingNotice,
                    .subscriptionExpired:
                    Self.pastRecords
                case .recordedToday, .meals, .goalDecided, .writtenMeals, .mealFeedback:
                    Self.pastRecords + [.sample(71.8, on: .sampleToday, at: 7, 5, from: .manual)]
                case .answeredNotice:
                    Self.pastRecords + [.sample(71.8, on: .sampleToday, at: 9, 30, from: .manual)]
                case .undelivered: Self.pastRecords + [Self.undeliveredRecord]
                case .rejected: [Self.correctedRecord]
                case .weeklyReviewed: WeightRecord.sampleWeeklyReviewedWeek
                }
            }

            var rejectedLines: [RejectedLine] {
                switch self {
                case .loading, .firstDay, .unrecordedToday, .earlierDaysAwaited, .recordedToday,
                    .startedDayUndecided,
                    .meals, .goalDecided, .awaitingNotice, .answeredNotice, .undelivered,
                    .writtenMeals, .weeklyReviewed, .subscriptionExpired, .mealFeedback:
                    []
                case .rejected:
                    [
                        Self.rejectedLine(
                            .sample(
                                71.9, on: CalendarDay.sampleToday.advanced(by: -1), at: 7, 20,
                                from: .manual),
                            serverHasValue: false),
                        Self.rejectedLine(
                            WeightRecord(
                                id: Self.correctedRecord.id,
                                kilograms: 70.2,
                                instant: Self.correctedRecord.instant,
                                timeZone: Self.correctedRecord.timeZone,
                                inputSource: .manual,
                                version: 2
                            ),
                            serverHasValue: true),
                        .meal(RejectedMealLine(meal: .sample(on: .sampleToday, at: 12, 10))),
                    ]
                }
            }

            var meals: [MealCard] {
                switch self {
                case .loading, .firstDay, .unrecordedToday, .earlierDaysAwaited, .recordedToday,
                    .startedDayUndecided,
                    .rejected, .awaitingNotice, .answeredNotice:
                    []
                case .weeklyReviewed: MealCard.sampleWeeklyReviewedWeek
                case .mealFeedback: [Self.mealWithFeedback]
                case .subscriptionExpired:
                    [
                        MealCard(
                            meal: .sample(
                                on: CalendarDay.sampleToday.advanced(by: -1), at: 21, 40),
                            status: .awaitingSubscription, recordedOnThisDevice: true)
                    ]
                case .undelivered:
                    [MealCard(meal: Self.undeliveredMeal, status: nil, recordedOnThisDevice: true)]
                case .meals, .goalDecided:
                    [
                        .sampleEstimated(.sample(on: .sampleToday, at: 7, 40)),
                        MealCard(
                            meal: .sample(on: .sampleToday, at: 12, 10, photoCount: 2),
                            status: .estimating, recordedOnThisDevice: true),
                        MealCard(
                            meal: .samplePicked(
                                eatenOn: CalendarDay.sampleToday.advanced(by: -1), at: 19, 40,
                                sentOn: .sampleToday, photoCount: 3),
                            status: nil, recordedOnThisDevice: true),
                    ]
                case .writtenMeals:
                    [
                        .sampleEstimated(
                            .sampleWritten(
                                from: Self.oneMealText, eatenOn: .sampleToday, at: 12, 0)),
                        MealCard(
                            meal: .sampleWritten(
                                from: Self.threeMealsText,
                                eatenOn: CalendarDay.sampleToday.advanced(by: -1), at: 19, 0),
                            status: .estimating, recordedOnThisDevice: false),
                        .sampleEstimated(
                            .sampleWritten(
                                from: Self.threeMealsText, eatenOn: .sampleToday, at: 7, 30)),
                        .sampleEstimated(
                            .sampleWritten(
                                from: Self.threeMealsText, eatenOn: .sampleToday, at: 12, 30)),
                    ]
                }
            }

            var conversation: Timeline.Conversation {
                switch self {
                case .loading, .firstDay, .unrecordedToday, .earlierDaysAwaited, .recordedToday,
                    .startedDayUndecided,
                    .rejected, .meals, .goalDecided, .awaitingNotice, .answeredNotice, .undelivered,
                    .weeklyReviewed, .subscriptionExpired, .mealFeedback:
                    .none
                case .writtenMeals:
                    Timeline.Conversation(
                        sentTexts: [Self.oneMealText, Self.threeMealsText, Self.deletedMealsText],
                        statuses: Dictionary(
                            uniqueKeysWithValues: [
                                Self.oneMealText, Self.threeMealsText, Self.deletedMealsText,
                            ].map {
                                ($0.id, SentTextStatus(classification: .meal, reply: .notRequested))
                            }),
                        replies: [], streams: [:])
                }
            }

            var mealFeedbacks: [MealFeedback] {
                self == .mealFeedback
                    ? [
                        MealFeedback(
                            mealId: Self.mealWithFeedback.meal.id,
                            body: "親子丼は卵と鶏肉でたんぱく質がしっかりとれます。次は野菜の多い汁物が合います。",
                            asksSetting: true)
                    ] : []
            }

            var notices: [Notice] {
                switch self {
                case .loading, .unrecordedToday, .earlierDaysAwaited, .recordedToday,
                    .startedDayUndecided,
                    .rejected, .meals, .undelivered, .writtenMeals, .weeklyReviewed,
                    .subscriptionExpired, .mealFeedback:
                    []
                case .firstDay:
                    [.sampleGoalSetup(on: .sampleToday, answered: false)]
                case .goalDecided:
                    [.sampleGoalSetup(on: .sampleToday, answered: true)]
                case .awaitingNotice:
                    [
                        .sampleMissedWeightRecord(
                            on: CalendarDay.sampleToday.advanced(by: -2), respondedAt: nil),
                        .sampleMissedWeightRecord(on: .sampleToday, respondedAt: nil),
                    ]
                case .answeredNotice:
                    [
                        .sampleMissedWeightRecord(
                            on: .sampleToday, respondedAt: (hour: 9, minute: 30))
                    ]
                }
            }

            var goals: [Goal] {
                switch self {
                case .goalDecided: [Self.goal]
                case .weeklyReviewed: [Goal.sampleWeeklyReviewed]
                case .loading, .firstDay, .unrecordedToday, .earlierDaysAwaited, .recordedToday,
                    .startedDayUndecided,
                    .rejected, .meals, .awaitingNotice, .answeredNotice, .undelivered,
                    .writtenMeals, .subscriptionExpired, .mealFeedback:
                    []
                }
            }

            var dailyGuides: [DailyGuide] {
                switch self {
                case .goalDecided: [.sample(for: Self.goal)]
                case .weeklyReviewed:
                    [DailyGuide.sampleFirst, DailyGuide.sampleReviewed]
                case .loading, .firstDay, .unrecordedToday, .earlierDaysAwaited, .recordedToday,
                    .startedDayUndecided,
                    .rejected, .meals, .awaitingNotice, .answeredNotice, .undelivered,
                    .writtenMeals, .subscriptionExpired, .mealFeedback:
                    []
                }
            }

            private static let goal = Goal.sampleLosing(startedOn: .sampleToday)

            var undeliveredRecords: UndeliveredRecords {
                switch self {
                case .loading, .firstDay, .unrecordedToday, .earlierDaysAwaited, .recordedToday,
                    .startedDayUndecided,
                    .rejected, .meals, .goalDecided, .awaitingNotice, .answeredNotice,
                    .writtenMeals, .weeklyReviewed, .subscriptionExpired, .mealFeedback:
                    .none
                case .undelivered:
                    UndeliveredRecords(records: [
                        UndeliveredRecords.Record(
                            kind: .weightRecord, id: Self.undeliveredRecord.id),
                        UndeliveredRecords.Record(kind: .meal, id: Self.undeliveredMeal.id),
                    ])
                }
            }

            private static let mealWithFeedback = MealCard.sampleEstimated(
                .sample(on: .sampleToday, at: 12, 10))

            private static let startedDay = CalendarDay.sampleToday.advanced(by: -10)

            private static let undeliveredRecord = WeightRecord.sample(
                71.8, on: .sampleToday, at: 7, 5, from: .manual)

            private static let undeliveredMeal = Meal.sample(on: .sampleToday, at: 12, 10)

            private static let oneMealText = SentText.sample(
                "昼はうどん", on: .sampleToday, at: 12, 0)

            private static let threeMealsText = SentText.sample(
                "昨日の夜はカレー、朝はパン、昼はうどん", on: .sampleToday, at: 15, 0)

            private static let deletedMealsText = SentText.sample(
                "夜はラーメン", on: .sampleToday, at: 21, 0)

            private static let pastRecords: [WeightRecord] = [
                .sample(72.8, on: startedDay, at: 7, 2, from: .manual),
                .sample(72.6, on: startedDay.advanced(by: 1), at: 6, 48, from: .sampleScaleApp),
                .sample(72.5, on: startedDay.advanced(by: 3), at: 7, 15, from: .manual),
                .sample(72.3, on: startedDay.advanced(by: 7), at: 7, 10, from: .manual),
                .sample(72.1, on: startedDay.advanced(by: 9), at: 6, 55, from: .sampleScaleApp),
                .sample(72.4, on: startedDay.advanced(by: 9), at: 21, 30, from: .manual),
            ]

            private static let correctedRecord = WeightRecord.sample(
                72.2, on: CalendarDay.sampleToday.advanced(by: -2), at: 7, 0, from: .manual)

            private static func rejectedLine(_ record: WeightRecord, serverHasValue: Bool)
                -> RejectedLine
            {
                .weight(RejectedWeightLine(record: record, serverHasValue: serverHasValue))
            }
        }
    }
#endif
