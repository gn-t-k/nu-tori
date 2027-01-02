import Foundation
import NuToriCore
import Testing

extension TimelineTests {
    @Suite("週の見直し")
    struct PlacingWeeklyReview {
        @Suite("1週を見直したとき")
        struct OneWeekReviewed {
            let scene: WeeklyReviewScene
            let review: WeeklyReview
            let before: WeightRecord
            let after: WeightRecord
            let recordedDay: WeightRecord
            let timeline: Timeline

            init() throws {
                scene = try WeeklyReviewScene()
                review = try scene.reviewed(
                    effectiveOn: CalendarDay(year: 2026, month: 10, day: 5),
                    reviewedAt: "2026-10-05T06:10:00+09:00", guide: scene.reviewedGuide,
                    estimate: scene.reviewedEstimate, mainReason: .expenditureChange)
                before = try .manual(72.1, at: "2026-10-05T06:00:00+09:00", in: "Asia/Tokyo")
                after = try .manual(72.0, at: "2026-10-05T07:00:00+09:00", in: "Asia/Tokyo")
                recordedDay = try .manual(72.2, at: "2026-10-03T07:00:00+09:00", in: "Asia/Tokyo")
                timeline = scene.timeline(
                    reviews: [review], weightRecords: [recordedDay, before, after],
                    today: CalendarDay(year: 2026, month: 10, day: 5))
            }

            @Test("見直した時刻の位置に振り返りのカードを置き、すぐ下に変更の知らせを置くこと")
            func placesCardAndNoticeAtReviewedTime() {
                #expect(
                    WeeklyReviewScene.itemIds(
                        on: CalendarDay(year: 2026, month: 10, day: 5), in: timeline) == [
                            "record-\(before.id.uuidString)",
                            "weekly-review-\(review.id.uuidString)",
                            "daily-guide-change-\(review.id.uuidString)",
                            "record-\(after.id.uuidString)",
                        ])
            }

            @Test("その月曜に聞いた質問を、振り返りのカードと変更の知らせの下に置き、ほかの月曜の質問を置かないこと")
            func placesMissingMealQuestionBelowNotice() {
                let monday = CalendarDay(year: 2026, month: 10, day: 5)
                let questions = [monday, monday.advanced(by: -7)].map {
                    MissingMealQuestion(
                        id: UUID(), slot: .lunch, askedDay: $0, missingDayCount: 8, answer: nil)
                }
                let timeline = scene.timeline(
                    reviews: [review], weightRecords: [after], missingMealQuestions: questions,
                    today: monday)

                #expect(
                    WeeklyReviewScene.itemIds(on: monday, in: timeline) == [
                        "weekly-review-\(review.id.uuidString)",
                        "daily-guide-change-\(review.id.uuidString)",
                        "missing-meal-question-\(questions[0].id.uuidString)",
                        "record-\(after.id.uuidString)",
                    ])
            }

            @Test("アプリからの知らせとして、自分の記録と間を空けること")
            func isSpokenByApp() throws {
                let day = try #require(timeline.days.first { $0.day.day == 5 })
                #expect(day.items.filter { $0.speaker == .app }.count == 2)
            }

            @Test("カードの週は、1週目なので目標の開始の日から日曜までにすること")
            func cardWeekStartsAtGoalStart() throws {
                let card = try #require(WeeklyReviewScene.card(in: timeline))
                #expect(
                    card.days
                        == CalendarDay(
                            year: 2026, month: 10, day: 1)...CalendarDay(
                            year: 2026, month: 10, day: 4))
            }

            @Test("見出しの週の日付は、月をまたがなければ終わりの日の月を省くこと")
            func cardDaysTextOmitsSameMonth() throws {
                let card = try #require(WeeklyReviewScene.card(in: timeline))
                #expect(card.daysText == "10月1日〜4日")
            }

            @Test("7日の丸は月〜日に並べ、その週に当たっていた1日の目安と比べること")
            func ringsCompareWithGuideOfTheWeek() throws {
                let card = try #require(WeeklyReviewScene.card(in: timeline))
                let guide = scene.initialGuide
                #expect(
                    card.rings == [
                        .beforeFirstDay(CalendarDay(year: 2026, month: 9, day: 28)),
                        .beforeFirstDay(CalendarDay(year: 2026, month: 9, day: 29)),
                        .beforeFirstDay(CalendarDay(year: 2026, month: 9, day: 30)),
                        .ring(
                            CalendarDay(year: 2026, month: 10, day: 1),
                            DayRing(
                                hasWeightRecord: false, food: .noMeals, dailyGuide: guide.amounts)),
                        .ring(
                            CalendarDay(year: 2026, month: 10, day: 2),
                            DayRing(
                                hasWeightRecord: false, food: .noMeals, dailyGuide: guide.amounts)),
                        .ring(
                            CalendarDay(year: 2026, month: 10, day: 3),
                            DayRing(
                                hasWeightRecord: true, food: .noMeals, dailyGuide: guide.amounts)),
                        .ring(
                            CalendarDay(year: 2026, month: 10, day: 4),
                            DayRing(
                                hasWeightRecord: false, food: .noMeals, dailyGuide: guide.amounts)),
                    ])
            }

            @Test("ペースの1行は、目標を立てて 14 日たっていないことを言うこと")
            func paceLineSaysPending() throws {
                let card = try #require(WeeklyReviewScene.card(in: timeline))
                #expect(card.paceText == "間に合うかは、目標を立てるか休みが終わって 14 日たつと出ます")
            }

            @Test("カードに見送りとまとめた週の文を出さないこと")
            func cardHasNoDeferralOrBatchText() throws {
                let card = try #require(WeeklyReviewScene.card(in: timeline))
                #expect(card.deferralText == nil)
                #expect(card.batchText == nil)
            }

            @Test("変更の知らせは、新しい1日の目安と変わった量を持つこと")
            func noticeHasNewGuideAndChange() throws {
                let notice = try #require(WeeklyReviewScene.changeNotice(in: timeline))
                #expect(notice.dailyGuide == scene.reviewedGuide)
                #expect(notice.changeKilocalories == -30)
            }

            @Test("変更の知らせの理由は、推定消費カロリーが下がったことを言うこと")
            func noticeSaysExpenditureDecreased() throws {
                let notice = try #require(WeeklyReviewScene.changeNotice(in: timeline))
                #expect(
                    notice.reasonText
                        == "推定消費カロリーが 2,190 から 2,140 kcal に下がったので、1日の目安も合わせて変えました。")
            }

            @Test("上端の1行に出さないこと")
            func isNotInUnansweredLines() {
                #expect(timeline.unansweredNoticeLines.isEmpty)
            }
        }

        @Suite("見送った週")
        struct Deferred {
            let review: WeeklyReview
            let timeline: Timeline

            init() throws {
                let scene = try WeeklyReviewScene()
                review = try scene.deferred(
                    effectiveOn: CalendarDay(year: 2026, month: 10, day: 5),
                    reviewedAt: "2026-10-05T06:10:00+09:00")
                timeline = scene.timeline(
                    reviews: [review], weightRecords: [],
                    today: CalendarDay(year: 2026, month: 10, day: 5))
            }

            @Test("振り返りのカードだけを置き、変更の知らせを置かないこと")
            func placesOnlyCard() {
                #expect(
                    WeeklyReviewScene.itemIds(
                        on: CalendarDay(year: 2026, month: 10, day: 5), in: timeline) == [
                            "weekly-review-\(review.id.uuidString)"
                        ])
            }

            @Test("カードに1日の目安がそのままであることを出すこと")
            func cardSaysGuideUnchanged() throws {
                let card = try #require(WeeklyReviewScene.card(in: timeline))
                #expect(card.deferralText == "1日の目安はそのままです。")
            }
        }

        @Suite("同じ時刻に3週をまとめて見直したとき")
        struct Batched {
            let latest: WeeklyReview
            let timeline: Timeline

            init() throws {
                let scene = try WeeklyReviewScene()
                let middleEstimate = scene.estimate(
                    effectiveOn: CalendarDay(year: 2026, month: 10, day: 12), kilocalories: 2120)
                let middleGuide = scene.guide(
                    estimate: middleEstimate,
                    effectiveOn: CalendarDay(
                        year: 2026, month: 10, day: 12), kilocalories: 1840)
                let latestEstimate = scene.estimate(
                    effectiveOn: CalendarDay(year: 2026, month: 10, day: 19), kilocalories: 2100)
                let latestGuide = scene.guide(
                    estimate: latestEstimate,
                    effectiveOn: CalendarDay(
                        year: 2026, month: 10, day: 19), kilocalories: 1820)
                let reviewedAt = "2026-10-19T07:00:00+09:00"
                latest = try scene.reviewed(
                    effectiveOn: CalendarDay(year: 2026, month: 10, day: 19),
                    reviewedAt: reviewedAt, guide: latestGuide, estimate: latestEstimate,
                    mainReason: .balanceChange)
                timeline = scene.timeline(
                    reviews: [
                        try scene.reviewed(
                            effectiveOn: CalendarDay(year: 2026, month: 10, day: 5),
                            reviewedAt: reviewedAt, guide: scene.reviewedGuide,
                            estimate: scene.reviewedEstimate, mainReason: .expenditureChange),
                        try scene.reviewed(
                            effectiveOn: CalendarDay(year: 2026, month: 10, day: 12),
                            reviewedAt: reviewedAt, guide: middleGuide, estimate: middleEstimate,
                            mainReason: .expenditureChange),
                        latest,
                    ],
                    extraEstimates: [middleEstimate, latestEstimate],
                    extraGuides: [middleGuide, latestGuide],
                    weightRecords: [], today: CalendarDay(year: 2026, month: 10, day: 19))
            }

            @Test("いちばん新しい週のカードと変更の知らせを1組だけ置くこと")
            func placesOnlyLatestPair() {
                #expect(
                    timeline.days.flatMap(\.items).map(\.id) == [
                        "weekly-review-\(latest.id.uuidString)",
                        "daily-guide-change-\(latest.id.uuidString)",
                    ])
            }

            @Test("カードに、ほかに見直した週の数を出すこと")
            func cardSaysOtherWeeks() throws {
                let card = try #require(WeeklyReviewScene.card(in: timeline))
                #expect(card.batchText == "ほかに 2 週を見直しました。")
            }

            @Test("変わった量は、まとめた最初の週の前の1日の目安と比べること")
            func changeComparesWithGuideBeforeFirstWeek() throws {
                let notice = try #require(WeeklyReviewScene.changeNotice(in: timeline))
                #expect(notice.changeKilocalories == -60)
            }

            @Test("理由の種類は、いちばん新しい週にサーバーが決めた主な理由にすること")
            func reasonUsesLatestMainReason() throws {
                let notice = try #require(WeeklyReviewScene.changeNotice(in: timeline))
                #expect(notice.reasonText == "この週は、期限に間に合うペースより早く減ったので、1日の目安と推定消費カロリーの差を縮めました。")
            }
        }

        @Suite("まとめて見直したいちばん新しい週が見送りのとき")
        struct BatchedEndingWithDeferral {
            let scene: WeeklyReviewScene
            let timeline: Timeline

            init() throws {
                scene = try WeeklyReviewScene()
                let reviewedAt = "2026-10-12T07:00:00+09:00"
                timeline = scene.timeline(
                    reviews: [
                        try scene.reviewed(
                            effectiveOn: CalendarDay(year: 2026, month: 10, day: 5),
                            reviewedAt: reviewedAt, guide: scene.reviewedGuide,
                            estimate: scene.reviewedEstimate, mainReason: .expenditureChange),
                        try scene.deferred(
                            effectiveOn: CalendarDay(year: 2026, month: 10, day: 12),
                            reviewedAt: reviewedAt),
                    ],
                    weightRecords: [], today: CalendarDay(year: 2026, month: 10, day: 12))
            }

            @Test("前の週までの変化を変更の知らせに出すこと")
            func noticeShowsChangeUntilPreviousWeek() throws {
                let notice = try #require(WeeklyReviewScene.changeNotice(in: timeline))
                #expect(notice.dailyGuide == scene.reviewedGuide)
                #expect(notice.changeKilocalories == -30)
            }

            @Test("カードに1日の目安がそのままであることを出すこと")
            func cardSaysGuideUnchanged() throws {
                let card = try #require(WeeklyReviewScene.card(in: timeline))
                #expect(card.deferralText == "1日の目安はそのままです。")
            }
        }

        @Suite("指す1日の目安がまだ届いていないとき")
        struct GuideNotArrived {
            let review: WeeklyReview
            let timeline: Timeline

            init() throws {
                let scene = try WeeklyReviewScene()
                review = try scene.reviewed(
                    effectiveOn: CalendarDay(year: 2026, month: 10, day: 5),
                    reviewedAt: "2026-10-05T06:10:00+09:00", guide: scene.reviewedGuide,
                    estimate: scene.reviewedEstimate, mainReason: .expenditureChange)
                timeline = scene.timeline(
                    reviews: [review], includesReviewedGuide: false, weightRecords: [],
                    today: CalendarDay(year: 2026, month: 10, day: 5))
            }

            @Test("振り返りのカードだけを置き、変更の知らせを描かないこと")
            func placesOnlyCard() {
                #expect(
                    WeeklyReviewScene.itemIds(
                        on: CalendarDay(year: 2026, month: 10, day: 5), in: timeline) == [
                            "weekly-review-\(review.id.uuidString)"
                        ])
            }
        }

        @Suite("月曜に立て直した週の、前の目標に書いた1日の目安")
        struct GoalSwitchedOnMonday {
            let review: WeeklyReview
            let timeline: Timeline

            init() throws {
                let scene = try WeeklyReviewScene()
                let monday = CalendarDay(year: 2026, month: 10, day: 5)
                let next = try Goal.maintaining(id: UUID())
                let switched = try Goal.losing(
                    id: scene.goal.id,
                    closure: Goal.Closure(
                        endedDay: monday, nextGoalId: next.id, endReason: .switched))
                review = try scene.reviewed(
                    effectiveOn: monday, reviewedAt: "2026-10-05T06:10:00+09:00",
                    guide: scene.reviewedGuide, estimate: scene.reviewedEstimate,
                    mainReason: .expenditureChange)
                timeline = scene.timeline(
                    reviews: [review], goals: [switched, next], weightRecords: [], today: monday)
            }

            @Test("振り返りのカードだけを置き、変更の知らせを出さないこと")
            func placesOnlyCard() {
                #expect(
                    WeeklyReviewScene.itemIds(
                        on: CalendarDay(year: 2026, month: 10, day: 5), in: timeline) == [
                            "weekly-review-\(review.id.uuidString)"
                        ])
            }
        }

        @Suite("変更の知らせの理由")
        struct ChangeReason {
            static let monday = CalendarDay(year: 2026, month: 10, day: 5)

            static func notice(
                scene: WeeklyReviewScene, goals: [Goal]? = nil, guideGoalId: UUID? = nil,
                kilocalories: Int, guideKilocalories: Int, mainReason: WeeklyReview.MainReason
            ) throws -> DailyGuideChangeNotice {
                let estimate = scene.estimate(effectiveOn: monday, kilocalories: kilocalories)
                let guide = scene.guide(
                    estimate: estimate, effectiveOn: monday, kilocalories: guideKilocalories,
                    goalId: guideGoalId)
                let timeline = scene.timeline(
                    reviews: [
                        try scene.reviewed(
                            effectiveOn: monday, reviewedAt: "2026-10-05T06:10:00+09:00",
                            guide: guide, estimate: estimate, mainReason: mainReason)
                    ],
                    goals: goals, extraEstimates: [estimate], extraGuides: [guide],
                    weightRecords: [], today: monday)
                return try #require(WeeklyReviewScene.changeNotice(in: timeline))
            }

            @Suite("推定消費カロリーが上がったとき")
            struct ExpenditureIncreased {
                let notice: DailyGuideChangeNotice

                init() throws {
                    notice = try ChangeReason.notice(
                        scene: try WeeklyReviewScene(), kilocalories: 2230,
                        guideKilocalories: 1920, mainReason: .expenditureChange)
                }

                @Test("上がったことを言うこと")
                func saysIncreased() {
                    #expect(
                        notice.reasonText
                            == "推定消費カロリーが 2,190 から 2,230 kcal に上がったので、1日の目安も合わせて変えました。")
                    #expect(notice.changeText == "+40 kcal")
                }
            }

            @Suite("1日の目安を推定消費カロリーからさらに下げたとき")
            struct BalanceIncreased {
                let notice: DailyGuideChangeNotice

                init() throws {
                    notice = try ChangeReason.notice(
                        scene: try WeeklyReviewScene(), kilocalories: 2190,
                        guideKilocalories: 1850, mainReason: .balanceChange)
                }

                @Test("この週の減り方が期限に間に合うペースより遅かったことを言うこと")
                func saysLoweredToMeetDeadline() {
                    #expect(
                        notice.reasonText
                            == "この週は、期限に間に合うペースより減り方が遅かったので、1日の目安と推定消費カロリーの差を広げました。")
                }
            }

            @Suite("1日の目安を推定消費カロリーに近づけたとき")
            struct BalanceDecreased {
                let notice: DailyGuideChangeNotice

                init() throws {
                    notice = try ChangeReason.notice(
                        scene: try WeeklyReviewScene(), kilocalories: 2140,
                        guideKilocalories: 1900, mainReason: .balanceChange)
                }

                @Test("この週の減り方が期限に間に合うペースより早かったことを言うこと")
                func saysAhead() {
                    #expect(notice.reasonText == "この週は、期限に間に合うペースより早く減ったので、1日の目安と推定消費カロリーの差を縮めました。")
                }
            }

            @Suite("維持で1日の目安を推定消費カロリーより下げたとき")
            struct MaintenanceBalanceIncreased {
                let notice: DailyGuideChangeNotice

                init() throws {
                    let maintaining = try Goal.maintaining(
                        startedOn: CalendarDay(year: 2026, month: 10, day: 1), kilograms: 72.4,
                        decidedAt: "2026-10-01T08:30:00+09:00")
                    notice = try ChangeReason.notice(
                        scene: try WeeklyReviewScene(goal: maintaining), kilocalories: 2190,
                        guideKilocalories: 1850, mainReason: .balanceChange)
                }

                @Test("体重の傾向が目標体重を上回っていることを言うこと")
                func saysTrendAboveTarget() {
                    #expect(
                        notice.reasonText
                            == "体重の傾向が目標の 72.4 kg を上回っているので、1日の目安を推定消費カロリーより少なめにしました。")
                }
            }

            @Suite("達成したあと")
            struct AfterAchievement {
                let notice: DailyGuideChangeNotice

                init() throws {
                    let achieved = try Goal.losing(
                        achievement: .inTokyo(
                            on: CalendarDay(year: 2026, month: 10, day: 3),
                            judgedAt: "2026-10-03T07:30:00+09:00"))
                    notice = try ChangeReason.notice(
                        scene: try WeeklyReviewScene(goal: achieved), kilocalories: 2190,
                        guideKilocalories: 1990, mainReason: .balanceChange)
                }

                @Test("1日の目安を推定消費カロリーに近づけていくことを言うこと")
                func saysEndingDeficit() {
                    #expect(notice.reasonText == "目標の体重に届いたので、1日の目安を推定消費カロリーまで少しずつ戻していきます。")
                }
            }

            @Suite("期限後の維持に移った週")
            struct MovedToMaintenance {
                let notice: DailyGuideChangeNotice

                init() throws {
                    let scene = try WeeklyReviewScene()
                    let maintenance = try Goal.maintaining(
                        startedOn: ChangeReason.monday, kilograms: 70.5,
                        decidedAt: "2026-10-05T06:10:00+09:00")
                    let closed = try Goal.losing(
                        id: scene.goal.id,
                        closure: Goal.Closure(
                            endedDay: ChangeReason.monday, nextGoalId: maintenance.id,
                            endReason: .movedToMaintenance))
                    notice = try ChangeReason.notice(
                        scene: scene, goals: [closed, maintenance], guideGoalId: maintenance.id,
                        kilocalories: 2190, guideKilocalories: 2190, mainReason: .balanceChange)
                }

                @Test("今の体重を保つ目標に切り替えたことを言うこと")
                func saysSwitchedToMaintenance() {
                    #expect(notice.reasonText == "期限を過ぎたので、今の体重を保つ目標に切り替えました。")
                }
            }
        }

        @Suite("月をまたぐ週の振り返りのカード")
        struct AcrossMonths {
            let card: WeeklyReviewCard

            init() throws {
                let scene = try WeeklyReviewScene(
                    goal: try Goal.losing(startedOn: CalendarDay(year: 2026, month: 9, day: 1)))
                let timeline = scene.timeline(
                    reviews: [
                        try scene.deferred(
                            effectiveOn: CalendarDay(year: 2026, month: 10, day: 5),
                            reviewedAt: "2026-10-05T06:10:00+09:00")
                    ],
                    weightRecords: [], today: CalendarDay(year: 2026, month: 10, day: 5))
                card = try #require(WeeklyReviewScene.card(in: timeline))
            }

            @Test("見出しの週の日付は、終わりの日にも月を書くこと")
            func cardDaysTextAcrossMonths() {
                #expect(card.daysText == "9月28日〜10月4日")
            }
        }

        @Suite("振り返りのカードのペースの1行")
        struct PaceLine {
            static func card(
                goal: Goal? = nil, deferredOn monday: CalendarDay, reviewedAt: String,
                weightRecords: [WeightRecord] = [], weightTrend: WeightTrend? = nil
            ) throws -> WeeklyReviewCard {
                let scene = try WeeklyReviewScene(goal: goal)
                let timeline = scene.timeline(
                    reviews: [try scene.deferred(effectiveOn: monday, reviewedAt: reviewedAt)],
                    weightRecords: weightRecords, weightTrend: weightTrend, today: monday)
                return try #require(WeeklyReviewScene.card(in: timeline))
            }

            static func achieved() throws -> Goal {
                try Goal.losing(
                    achievement: .inTokyo(
                        on: CalendarDay(year: 2026, month: 11, day: 8),
                        judgedAt: "2026-11-08T07:30:00+09:00"))
            }

            @Suite("間に合うとき")
            struct OnTrack {
                let card: WeeklyReviewCard

                init() throws {
                    let records = try ["02", "04", "06", "08"].map {
                        try WeightRecord.manual(
                            71.5, at: "2026-10-\($0)T07:00:00+09:00", in: "Asia/Tokyo")
                    }
                    card = try PaceLine.card(
                        goal: try Goal.losing(startedOn: CalendarDay(year: 2026, month: 9, day: 1)),
                        deferredOn: CalendarDay(year: 2026, month: 10, day: 12),
                        reviewedAt: "2026-10-12T06:10:00+09:00", weightRecords: records,
                        weightTrend: WeightTrend(days: [
                            .init(day: CalendarDay(year: 2026, month: 9, day: 27), kilograms: 72.0),
                            .init(
                                day: CalendarDay(year: 2026, month: 10, day: 11), kilograms: 71.0),
                        ]))
                }

                @Test("傾向の1週間の変化を出すこと")
                func showsWeeklyChange() {
                    #expect(card.paceText == "間に合うペース・−0.5 kg／週")
                }
            }

            @Suite("その週に達成していたとき")
            struct AchievedThisWeek {
                let card: WeeklyReviewCard

                init() throws {
                    card = try PaceLine.card(
                        goal: try PaceLine.achieved(),
                        deferredOn: CalendarDay(year: 2026, month: 11, day: 9),
                        reviewedAt: "2026-11-09T06:10:00+09:00")
                }

                @Test("達成した日を出すこと")
                func showsAchievedDay() {
                    #expect(card.paceText == "11月8日に 68.0 kg を達成しました")
                }
            }

            @Suite("達成した週のあとの週のとき")
            struct AfterAchievedWeek {
                let card: WeeklyReviewCard

                init() throws {
                    card = try PaceLine.card(
                        goal: try PaceLine.achieved(),
                        deferredOn: CalendarDay(year: 2026, month: 11, day: 16),
                        reviewedAt: "2026-11-16T06:10:00+09:00")
                }

                @Test("目標に届いていて次の目標を選べることを出すこと")
                func showsReachedAndNextGoal() {
                    #expect(card.paceText == "目標に届いています・次の目標を選べます")
                }
            }

            @Suite("期限の日を過ぎた週のとき")
            struct DeadlinePassed {
                let card: WeeklyReviewCard

                init() throws {
                    card = try PaceLine.card(
                        deferredOn: CalendarDay(year: 2026, month: 12, day: 28),
                        reviewedAt: "2026-12-28T06:10:00+09:00")
                }

                @Test("期限の日を出すこと")
                func showsDeadline() {
                    #expect(card.paceText == "12月24日が期限でした")
                }
            }
        }

        @Suite("目標がないあいだ")
        struct NoGoal {
            let timeline: Timeline

            init() throws {
                let scene = try WeeklyReviewScene()
                let review = try scene.deferred(
                    effectiveOn: CalendarDay(year: 2026, month: 10, day: 5),
                    reviewedAt: "2026-10-05T06:10:00+09:00")
                timeline = scene.timeline(
                    reviews: [review], goals: [], weightRecords: [],
                    today: CalendarDay(year: 2026, month: 10, day: 5))
            }

            @Test("振り返りのカードも変更の知らせも出さないこと")
            func placesNothing() {
                #expect(timeline.days.flatMap(\.items).isEmpty)
            }
        }
    }
}
