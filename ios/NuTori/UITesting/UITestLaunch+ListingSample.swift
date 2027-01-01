#if DEBUG
    import Foundation
    import NuToriAPI
    import NuToriCore

    extension UITestLaunch {
        // 値は `site/src/pages/daily-guide/daily-guide-example.json` から写し、P・F・C はサーバーの `computeMacronutrientGuides`（目標体重 74.4 kg）で出す
        func listingSampleScenario(
            _ estimation: ListingSampleEstimation, weighedToday: Bool = true,
            learnsUsualDishes: Bool = false, ateToday: Bool = false
        ) -> FakeSyncServer.Scenario {
            let today = clock.today()
            let sample = ListingSample(timeZone: clock.timeZone())
            let weeks = ListingSample.weeks.filter { sample.day($0.effectiveOn) <= today }
            let days = ListingSample.days.filter {
                weighedToday
                    ? sample.day($0.calendarDay) <= today : sample.day($0.calendarDay) < today
            }
            return .init(
                records: [.goal(sample.goal)]
                    + weeks.enumerated().flatMap { index, week in
                        sample.records(of: week, at: index)
                    }
                    + days.enumerated().map { index, day in sample.weight(of: day, at: index) }
                    + days.enumerated().filter { sample.day($0.element.calendarDay) < today }
                    .flatMap { index, day in
                        sample.meals(sample.plannedMeals(of: day, at: index), of: day, at: index)
                    }
                    + days.enumerated().filter {
                        ateToday && sample.day($0.element.calendarDay) == today
                    }
                    .flatMap { index, day in
                        sample.meals(ListingSample.mealsBeforeDinner, of: day, at: index)
                    }
                    + (days.last { sample.day($0.calendarDay) < today }.map {
                        sample.feedback(on: $0, lineCount: values.listingReplyLineCount ?? 0)
                    } ?? [])
                    + [
                        .weightTrend(
                            SyncedWeightTrend(
                                days: days.map {
                                    .init(
                                        calendarDay: $0.calendarDay,
                                        trendKilograms: $0.trendKilograms)
                                })),
                        sample.usualWeighingTime,
                    ],
                startedOn: ListingSample.goalStartedOn,
                estimatedDishes: estimation.estimatedDishes,
                mealEstimation: estimation.mealEstimation,
                answerSentText: estimation.answerSentText,
                learnsUsualDishes: learnsUsualDishes)
        }

        func listingSampleBeforeGoalScenario() -> FakeSyncServer.Scenario {
            let sample = ListingSample(timeZone: clock.timeZone())
            let day = ListingSample.days[0]
            let clock = clock
            return .init(
                records: [
                    sample.weight(of: day, at: 0),
                    .weightTrend(
                        SyncedWeightTrend(days: [
                            .init(calendarDay: day.calendarDay, trendKilograms: day.trendKilograms)
                        ])),
                ],
                startedOn: ListingSample.goalStartedOn,
                goalSetup: FakeSyncServer.GoalSetupAnswers(
                    preview: GoalSetupPreview(canBackCalculate: true, canOfferLoseProposals: true),
                    proposals: { ListingSample.goalProposals($0) },
                    assessCustomTargetWeight: { _, _ in
                        .rejected(reason: .paceTooFast, nearestAcceptedTargetWeightKilograms: nil)
                    },
                    now: { clock.now() }))
        }

        // ウィジェットは端末の時計の日しか出さないので、見本の水曜の記録を、アプリの時計の日に置く
        func listingSampleOnClockDayScenario() -> FakeSyncServer.Scenario {
            let sample = ListingSample(timeZone: clock.timeZone())
            let today = TimelineDayText.startedOn(for: clock.today())
            let week = ListingSample.weeks[ListingSample.weeks.count - 1].starting(on: today)
            let day = ListingSample.days[ListingSample.days.count - 1].moved(to: today)
            return .init(
                records: [.goal(sample.goal), sample.weight(of: day, at: 0)]
                    + sample.records(of: week, at: 0)
                    + sample.meals([ListingSample.curryForLunch], of: day, at: 0),
                startedOn: today)
        }

        private struct ListingSample {
            let timeZone: TimeZone

            nonisolated static let goalStartedOn = "2026-01-05"
            static let targetWeightKilograms = 74.4
            nonisolated static let startingWeightTrendKilograms = 78.3804
            nonisolated static let initialExpenditureKilocalories = 2399
            static let deadlineOn = "2026-03-30"

            struct Week {
                let effectiveOn: String
                let expenditureKilocalories: Int
                let guide: (energy: Int, protein: Int, fat: Int, carbohydrate: Int)
                let limitHits: [SyncedDailyGuide.LimitHit]
                let mainReason: SyncedWeeklyReview.MainReason?

                func starting(on day: String) -> Week {
                    Week(
                        effectiveOn: day, expenditureKilocalories: expenditureKilocalories,
                        guide: guide, limitHits: limitHits, mainReason: mainReason)
                }
            }

            static let weeks = [
                Week(
                    effectiveOn: goalStartedOn,
                    expenditureKilocalories: initialExpenditureKilocalories,
                    guide: (2050, 120, 55, 270), limitHits: [], mainReason: nil),
                Week(
                    effectiveOn: "2026-01-12", expenditureKilocalories: 2287,
                    guide: (1900, 120, 55, 230), limitHits: [.weeklyChange],
                    mainReason: .expenditureChange),
                Week(
                    effectiveOn: "2026-01-19", expenditureKilocalories: 2154,
                    guide: (1750, 120, 50, 205), limitHits: [.weeklyChange],
                    mainReason: .expenditureChange),
            ]

            struct Day {
                let calendarDay: String
                let kilograms: Double
                let trendKilograms: Double

                func moved(to day: String) -> Day {
                    Day(calendarDay: day, kilograms: kilograms, trendKilograms: trendKilograms)
                }
            }

            static let days = [
                Day(calendarDay: "2026-01-05", kilograms: 78.1, trendKilograms: 78.3524),
                Day(calendarDay: "2026-01-06", kilograms: 78.5, trendKilograms: 78.3671),
                Day(calendarDay: "2026-01-07", kilograms: 78.9, trendKilograms: 78.4204),
                Day(calendarDay: "2026-01-08", kilograms: 78.8, trendKilograms: 78.4584),
                Day(calendarDay: "2026-01-09", kilograms: 78.4, trendKilograms: 78.4525),
                Day(calendarDay: "2026-01-10", kilograms: 78.7, trendKilograms: 78.4773),
                Day(calendarDay: "2026-01-11", kilograms: 78.4, trendKilograms: 78.4696),
                Day(calendarDay: "2026-01-12", kilograms: 78.7, trendKilograms: 78.4926),
                Day(calendarDay: "2026-01-13", kilograms: 78.3, trendKilograms: 78.4733),
                Day(calendarDay: "2026-01-14", kilograms: 78.0, trendKilograms: 78.4260),
                Day(calendarDay: "2026-01-15", kilograms: 78.4, trendKilograms: 78.4234),
                Day(calendarDay: "2026-01-16", kilograms: 78.5, trendKilograms: 78.4311),
                Day(calendarDay: "2026-01-17", kilograms: 78.0, trendKilograms: 78.3880),
                Day(calendarDay: "2026-01-18", kilograms: 78.1, trendKilograms: 78.3592),
                Day(calendarDay: "2026-01-19", kilograms: 77.7, trendKilograms: 78.2932),
                Day(calendarDay: "2026-01-20", kilograms: 77.7, trendKilograms: 78.2339),
                Day(calendarDay: "2026-01-21", kilograms: 77.8, trendKilograms: 78.1905),
            ]

            var goal: SyncedGoal {
                SyncedGoal(
                    id: Self.goalId, startedOn: Self.goalStartedOn,
                    startingWeightTrendKilograms: Self.startingWeightTrendKilograms,
                    targetWeightKilograms: Self.targetWeightKilograms,
                    decidedAt: date(Self.goalStartedOn, hour: 7, minute: 10), timeZone: timeZone,
                    direction: .lose(.init(deadlineOn: Self.deadlineOn, pacePlan: .custom)),
                    achievement: nil, deadlineConfirmation: nil, closure: nil)
            }

            func records(of week: Week, at index: Int) -> [SyncChange] {
                let estimateId = Self.id(0x71, index)
                let guideId = Self.id(0x72, index)
                let estimatedAt =
                    week.mainReason == nil
                    ? date(week.effectiveOn, hour: 7, minute: 10)
                    : date(week.effectiveOn, hour: 0, minute: 5)
                let estimate = SyncChange.expenditureEstimate(
                    SyncedExpenditureEstimate(
                        id: estimateId, effectiveOn: week.effectiveOn,
                        expenditureKilocalories: week.expenditureKilocalories,
                        estimatedAt: estimatedAt,
                        initialSource: week.mainReason == nil ? .formula : nil))
                let guide = SyncChange.dailyGuide(
                    SyncedDailyGuide(
                        id: guideId, goalId: Self.goalId, expenditureEstimateId: estimateId,
                        effectiveOn: week.effectiveOn, energyKilocalories: week.guide.energy,
                        proteinGrams: week.guide.protein, fatGrams: week.guide.fat,
                        carbohydrateGrams: week.guide.carbohydrate, limitHits: week.limitHits))
                guard let mainReason = week.mainReason else { return [estimate, guide] }
                return [
                    estimate, guide,
                    .weeklyReview(
                        SyncedWeeklyReview(
                            id: Self.id(0x73, index), effectiveOn: week.effectiveOn,
                            reviewedAt: estimatedAt, timeZone: timeZone,
                            outcome: .reviewed(
                                expenditureEstimateId: estimateId, dailyGuideId: guideId,
                                mainReason: mainReason))),
                ]
            }

            func weight(of day: Day, at index: Int) -> SyncChange {
                .weightRecord(
                    SyncedWeightRecord(
                        id: Self.id(0x74, index), weightKilograms: day.kilograms,
                        measuredAt: date(day.calendarDay, hour: 7, minute: 0), timeZone: timeZone,
                        version: 1, imported: nil))
            }

            var usualWeighingTime: SyncChange {
                .usualWeighingTime(
                    SyncedUsualWeighingTime(id: Self.id(0x7b, 0), minuteOfDay: 7 * 60))
            }

            struct Meal {
                let hour: Int
                let minute: Int
                let text: String
                let dishes: [ListingSampleDish]
            }

            static let breakfast = Meal(hour: 7, minute: 30, text: "朝はおにぎり", dishes: [.onigiri])
            static let lunch = Meal(hour: 12, minute: 30, text: "昼は親子丼", dishes: [.oyakodon])
            static let dinner = Meal(hour: 19, minute: 0, text: "夜はカレーライス", dishes: [.curry])
            static let snack = Meal(hour: 15, minute: 0, text: "おやつにチョコ", dishes: [.chocolate])
            static let curryAndGyoza = Meal(
                hour: 19, minute: 0, text: "夜はカレーとぎょうざ", dishes: [.curry, .gyoza])

            static let curryForLunch = Meal(
                hour: 12, minute: 30, text: "昼はカレーライス", dishes: [.curry])

            // 掲載の1枚目に並ぶ記録と、料理と時刻をそろえる
            static let mealsBeforeDinner = [
                Meal(hour: 7, minute: 30, text: "朝はお茶漬けを食べた", dishes: [.ochazuke]),
                curryForLunch,
                Meal(hour: 15, minute: 30, text: "おやつにグラノーラバー", dishes: [.granolaBar]),
            ]

            static let dailyMeals = [breakfast, lunch, dinner]

            static let weekdayMeals: [[Meal]] = [
                dailyMeals + [snack],
                [breakfast, lunch, curryAndGyoza],
                [Meal(hour: 7, minute: 30, text: "朝はお茶漬け", dishes: [.ochazuke]), lunch, dinner],
                [breakfast, lunch, snack, curryAndGyoza],
                [
                    breakfast, lunch,
                    Meal(
                        hour: 20, minute: 0, text: "飲み会で唐揚げとぎょうざとポテト、ビール2杯",
                        dishes: [.karaage, .gyoza, .fries, .beer]),
                ],
                [lunch, dinner],
                dailyMeals,
            ]

            func plannedMeals(of sampleDay: Day, at dayIndex: Int) -> [Meal] {
                guard let currentWeek = Self.weeks.last,
                    day(sampleDay.calendarDay) < day(currentWeek.effectiveOn)
                else { return Self.dailyMeals }
                return Self.weekdayMeals[dayIndex % 7]
            }

            func meals(_ meals: [Meal], of day: Day, at dayIndex: Int) -> [SyncChange] {
                meals.enumerated().flatMap {
                    mealIndex, meal -> [SyncChange] in
                    let base = dayIndex * 10 + mealIndex
                    let sentTextId = Self.id(0x75, base)
                    let mealId = Self.id(0x76, base)
                    let sentAt = date(day.calendarDay, hour: meal.hour, minute: meal.minute)
                    return [
                        .sentText(
                            SyncedSentText(
                                id: sentTextId, body: meal.text, sentAt: sentAt, timeZone: timeZone)
                        ),
                        .sentTextStatus(
                            SyncedSentTextStatus(
                                sentTextId: sentTextId, classification: .meal, reply: .notRequested)
                        ),
                        .meal(
                            SyncedMeal(
                                id: mealId, eatenAt: sentAt,
                                eatenUtcOffsetSeconds: timeZone.secondsFromGMT(for: sentAt),
                                sentAt: sentAt, sentTimeZone: timeZone,
                                entryMethod: .written(sentTextId: sentTextId), photoIds: [])),
                        .mealEstimationStatus(.init(mealId: mealId, status: .estimated)),
                    ]
                        + meal.dishes.enumerated().flatMap { dishIndex, dish in
                            dish.changes(mealId: mealId, position: dishIndex) {
                                Self.id(0x77, base * 1000 + dishIndex * 100 + $0)
                            }
                        }
                }
            }

            static let replyLines = [
                "- 朝のおにぎりは炭水化物が中心です",
                "- 昼の親子丼でたんぱく質がとれています",
                "- 夜のカレーは脂質が多めです",
                "- 3食の合計は目安より少なめです",
                "- 明日の朝は卵を足すとよさそうです",
                "- 野菜をもう一品足せるとよいです",
                "- 汁物を足すと満足感が上がります",
                "- 間食は控えめにできています",
            ]

            func feedback(on day: Day, lineCount: Int) -> [SyncChange] {
                let sentTextId = Self.id(0x79, 0)
                return [
                    .sentText(
                        SyncedSentText(
                            id: sentTextId, body: "ここまでの食事のフィードバックをください。",
                            sentAt: date(day.calendarDay, hour: 21, minute: 0), timeZone: timeZone)),
                    .sentTextStatus(
                        SyncedSentTextStatus(
                            sentTextId: sentTextId, classification: .conversation, reply: .replied)),
                    .aiUtterance(
                        SyncedAiUtterance(
                            id: Self.id(0x7a, 0),
                            body: (["今日も3食とも記録できています。"] + Self.replyLines.prefix(lineCount))
                                .joined(separator: "\n"),
                            sentTextId: sentTextId, mealIds: [])),
                ]
            }

            func day(_ text: String) -> CalendarDay {
                guard let day = CalendarDay(yearMonthDay: text) else {
                    preconditionFailure("YYYY-MM-DD の形でない \(text)")
                }
                return day
            }

            private func date(_ text: String, hour: Int, minute: Int) -> Date {
                var calendar = Calendar(identifier: .gregorian)
                calendar.timeZone = timeZone
                let day = day(text)
                guard
                    let date = calendar.date(
                        from: DateComponents(
                            year: day.year, month: day.month, day: day.day, hour: hour,
                            minute: minute))
                else {
                    preconditionFailure("\(text) の \(hour):\(minute) を作れない")
                }
                return date
            }

            nonisolated static func goalProposals(_ requested: GoalProposalsPlan) -> GoalProposals {
                let plan: GoalProposals.Plan
                switch requested {
                case .weightChange(.lose, let deadlineOn):
                    plan = .weightChange(
                        .init(
                            direction: .lose, deadlineOn: deadlineOn,
                            proposals: [
                                offered(.gentle, 75.9, (2200, 120, 60, 295), difference: -200),
                                offered(.standard, 73.3, (1950, 115, 55, 250), difference: -450),
                                offered(.hard, 70.8, (1750, 115, 50, 210), difference: -650),
                            ],
                            acceptedTargetWeightRange: .init(
                                minimumKilograms: 70.8, maximumKilograms: 78.3,
                                fastestEndReason: .paceTooFast)))
                case .weightChange(.gain, _), .maintain:
                    preconditionFailure("見本の人の目標を立てる場面は、減量だけを開く")
                }
                return GoalProposals(
                    startedOn: goalStartedOn,
                    expenditureKilocalories: initialExpenditureKilocalories,
                    expenditureSource: .backCalculated,
                    startingWeightTrendKilograms: startingWeightTrendKilograms,
                    lastWeightRecordedOn: goalStartedOn, plan: plan)
            }

            nonisolated private static func offered(
                _ pace: GoalProposals.Pace, _ kilograms: Double,
                _ guide: (energy: Int, protein: Int, fat: Int, carbohydrate: Int),
                difference: Int
            ) -> GoalProposals.Proposal {
                .offered(
                    .init(
                        pace: pace, targetWeightKilograms: kilograms,
                        dailyGuide: DailyGuidePlan(
                            energyKilocalories: guide.energy, proteinGrams: guide.protein,
                            fatGrams: guide.fat, carbohydrateGrams: guide.carbohydrate),
                        difficulty: pace,
                        dailyGuideDifferenceKilocalories: difference))
            }

            private static let goalId = id(0x70, 0)

            private static func id(_ kind: Int, _ index: Int) -> UUID {
                let text = String(format: "%08x-0000-4000-8000-%012d", kind, index)
                guard let id = UUID(uuidString: text) else {
                    preconditionFailure("UUID の形でない \(text)")
                }
                return id
            }
        }
    }
#endif
