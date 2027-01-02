import Foundation
import NuToriAPI
import NuToriCore
import Testing

@Suite("週の振り返り")
struct WeekRecapTests {
    static func day(_ month: Int, _ day: Int) -> CalendarDay {
        CalendarDay(year: 2026, month: month, day: day)
    }

    static func recap(
        weekOf day: CalendarDay, today: CalendarDay, goals: [Goal]? = nil,
        dailyGuides: [DailyGuide] = [], expenditureEstimates: [ExpenditureEstimate] = [],
        weeklyReviews: [WeeklyReview] = [], weightTrend: WeightTrend? = nil,
        weightRecords: [WeightRecord] = [], meals: [MealCard] = []
    ) throws -> WeekRecap? {
        WeekRecap(
            weekOf: day, today: today,
            records: .fixture(
                goals: try goals ?? [.losing()], dailyGuides: dailyGuides,
                expenditureEstimates: expenditureEstimates, weeklyReviews: weeklyReviews,
                weightTrend: weightTrend, weightRecords: weightRecords),
            meals: meals)
    }

    @Suite("週の日の並び")
    struct Days {
        @Suite("目標を立てた週")
        struct FirstWeek {
            let recap: WeekRecap

            init() throws {
                recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(9, 30), today: WeekRecapTests.day(10, 10)))
            }

            @Test("立てた日から日曜までを並べ、1週目にすること")
            func startsOnStartedDay() {
                #expect(
                    recap.days.map(\.day)
                        == Array(WeekRecapTests.day(10, 1)...WeekRecapTests.day(10, 4)))
                #expect(recap.weekNumber == 1)
                #expect(recap.title == "10月1日〜4日")
                #expect(recap.weekLabel == "減量の1週目")
            }
        }

        @Suite("そのあとの週")
        struct LaterWeek {
            let recap: WeekRecap

            init() throws {
                recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(10, 15), today: WeekRecapTests.day(10, 20)))
            }

            @Test("月曜から日曜までの7日を並べ、開始の日の週から数えること")
            func hasSevenDays() {
                #expect(
                    recap.days.map(\.day)
                        == Array(WeekRecapTests.day(10, 12)...WeekRecapTests.day(10, 18)))
                #expect(recap.weekNumber == 3)
                #expect(recap.title == "10月12日〜18日")
            }

            @Test("体重の画面を日曜で開くこと")
            func opensWeightScreenOnSunday() {
                #expect(recap.weightScreenDay == WeekRecapTests.day(10, 18))
            }
        }

        @Suite("月をまたぐ週")
        struct SpanningMonths {
            let recap: WeekRecap

            init() throws {
                recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(10, 26), today: WeekRecapTests.day(11, 5)))
            }

            @Test("終わりの日にも月を書くこと")
            func writesMonthOfLastDay() {
                #expect(recap.title == "10月26日〜11月1日")
            }
        }

        @Suite("今日を含む週")
        struct InProgressWeek {
            let recap: WeekRecap

            init() throws {
                recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(10, 14), today: WeekRecapTests.day(10, 14)))
            }

            @Test("今日までを並べ、途中と書くこと")
            func endsToday() {
                #expect(recap.isInProgress)
                #expect(
                    recap.days.map(\.day)
                        == Array(WeekRecapTests.day(10, 12)...WeekRecapTests.day(10, 14)))
                #expect(recap.title == "10月12日〜18日（途中）")
            }

            @Test("体重の画面を今日で開くこと")
            func opensWeightScreenToday() {
                #expect(recap.weightScreenDay == WeekRecapTests.day(10, 14))
            }
        }

        @Suite("目標を立てる前の週")
        struct BeforeGoal {
            let recap: WeekRecap?

            init() throws {
                recap = try WeekRecapTests.recap(
                    weekOf: WeekRecapTests.day(9, 24), today: WeekRecapTests.day(10, 10))
            }

            @Test("振り返りを出さないこと")
            func hasNoRecap() {
                #expect(recap == nil)
            }
        }
    }

    @Suite("食べた量")
    struct Food {
        let recap: WeekRecap
        let average: WeekRecap.AverageFood
        let secondWeekGuide: DailyGuide

        init() throws {
            let goal = try Goal.losing()
            let firstGuide = DailyGuide(
                id: UUID(), goalId: goal.id, expenditureEstimateId: UUID(),
                effectiveDay: WeekRecapTests.day(10, 1), energyKilocalories: 1900,
                proteinGrams: 120, fatGrams: 55, carbohydrateGrams: 230, limitHits: [])
            secondWeekGuide = DailyGuide(
                id: UUID(), goalId: goal.id, expenditureEstimateId: UUID(),
                effectiveDay: WeekRecapTests.day(10, 5), energyKilocalories: 1850,
                proteinGrams: 110, fatGrams: 50, carbohydrateGrams: 240, limitHits: [])
            recap = try #require(
                try WeekRecapTests.recap(
                    weekOf: WeekRecapTests.day(10, 5), today: WeekRecapTests.day(10, 7),
                    goals: [goal], dailyGuides: [firstGuide, secondWeekGuide],
                    meals: [
                        try .fixture(
                            eatenAt: "2026-10-05T12:00:00+09:00", status: .estimated,
                            nutrients: [
                                .energyKcal: 1800, .proteinG: 100, .fatG: 50,
                                .carbohydrateG: 220,
                            ]),
                        try .fixture(
                            eatenAt: "2026-10-07T12:00:00+09:00", status: .estimated,
                            nutrients: [
                                .energyKcal: 1100, .proteinG: 60, .fatG: 30,
                                .carbohydrateG: 130,
                            ]),
                        try .fixture(
                            eatenAt: "2026-10-07T19:00:00+09:00", status: .estimated,
                            nutrients: [
                                .energyKcal: 1001, .proteinG: 59, .fatG: 21,
                                .carbohydrateG: 111,
                            ]),
                        try .fixture(eatenAt: "2026-10-07T21:00:00+09:00", status: .estimating),
                    ]))
            average = try #require(recap.averageFood)
        }

        @Test("その週に当たっていた1日の目安と比べること")
        func comparesWithGuideOfWeek() {
            #expect(recap.foodGuide == .same(secondWeekGuide.amounts))
        }

        @Test("平均は、食べた量が分かった日だけで出すこと")
        func averagesRecordedDays() {
            #expect(average.energyKilocalories == 1951)
            #expect(average.proteinGrams == 110)
            #expect(average.fatGrams == 51)
            #expect(average.carbohydrateGrams == 231)
        }

        @Test("記録の無い日があれば、記録した日の数を添えること")
        func labelsRecordedDayCount() {
            #expect(average.label == "記録した 2 日の平均")
        }
    }

    @Suite("途中から休んだ週")
    struct RestingFromMidweek {
        let recap: WeekRecap
        let guide: DailyGuide
        let rest: Goal.Rest

        init() throws {
            rest = Goal.Rest(
                id: UUID(), startedDay: WeekRecapTests.day(10, 7),
                resumesDay: WeekRecapTests.day(10, 14),
                dailyGuide: DailyGuidePlan(
                    energyKilocalories: 2250, proteinGrams: 110, fatGrams: 62,
                    carbohydrateGrams: 313))
            let goal = try Goal.losing(rests: [rest])
            guide = DailyGuide(
                id: UUID(), goalId: goal.id, expenditureEstimateId: UUID(),
                effectiveDay: WeekRecapTests.day(10, 5), energyKilocalories: 1850,
                proteinGrams: 110, fatGrams: 50, carbohydrateGrams: 240, limitHits: [])
            recap = try #require(
                try WeekRecapTests.recap(
                    weekOf: WeekRecapTests.day(10, 5), today: WeekRecapTests.day(10, 8),
                    goals: [goal], dailyGuides: [guide],
                    meals: [
                        try .fixture(
                            eatenAt: "2026-10-06T12:00:00+09:00", status: .estimated,
                            nutrients: [.energyKcal: 1850]),
                        try .fixture(
                            eatenAt: "2026-10-07T12:00:00+09:00", status: .estimated,
                            nutrients: [.energyKcal: 2250]),
                        try .fixture(
                            eatenAt: "2026-10-08T12:00:00+09:00", status: .estimated,
                            nutrients: [.energyKcal: 2250]),
                    ]))
        }

        @Test("目安は、日ごとの目安と、食べた量が分かった日の平均にすること")
        func followsGuideOfEachDay() {
            #expect(
                recap.foodGuide
                    == .includingRest(
                        average: DailyGuidePlan(
                            energyKilocalories: 2117, proteinGrams: 110, fatGrams: 58,
                            carbohydrateGrams: 289),
                        days: [
                            .init(day: WeekRecapTests.day(10, 5), amounts: guide.amounts),
                            .init(day: WeekRecapTests.day(10, 6), amounts: guide.amounts),
                            .init(day: WeekRecapTests.day(10, 7), amounts: rest.dailyGuide),
                            .init(day: WeekRecapTests.day(10, 8), amounts: rest.dailyGuide),
                        ]))
            #expect(recap.averageFood?.energyKilocalories == 2117)
        }
    }

    @Suite("どの日も食べた量が分かったとき")
    struct EveryDayRecorded {
        let average: WeekRecap.AverageFood

        init() throws {
            let recap = try #require(
                try WeekRecapTests.recap(
                    weekOf: WeekRecapTests.day(10, 5), today: WeekRecapTests.day(10, 5),
                    meals: [
                        try .fixture(
                            eatenAt: "2026-10-05T12:00:00+09:00", status: .estimated,
                            nutrients: [.energyKcal: 1800])
                    ]))
            average = try #require(recap.averageFood)
        }

        @Test("平均にだけすること")
        func labelsPlainAverage() {
            #expect(average.label == "平均")
        }
    }

    @Suite("食べた量が分かった日が無いとき")
    struct NoRecordedDay {
        let recap: WeekRecap

        init() throws {
            recap = try #require(
                try WeekRecapTests.recap(
                    weekOf: WeekRecapTests.day(10, 5), today: WeekRecapTests.day(10, 6)))
        }

        @Test("平均を出さないこと")
        func hasNoAverage() {
            #expect(recap.averageFood == nil)
        }
    }

    static func trend(_ days: [(CalendarDay, Double)]) -> WeightTrend {
        WeightTrend(days: days.map { WeightTrend.Day(day: $0.0, kilograms: $0.1) })
    }

    static func weightRecords(on days: [CalendarDay], kilograms: Double = 70.0) throws
        -> [WeightRecord]
    {
        try days.map {
            try .manual(kilograms, at: "\($0.yearMonthDay)T07:00:00+09:00", in: "Asia/Tokyo")
        }
    }

    @Suite("一番上のペース")
    struct TopLine {
        @Suite("間に合うとき")
        struct OnTrack {
            let line: WeekRecap.TopLine

            init() throws {
                let recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(10, 19), today: WeekRecapTests.day(10, 27),
                        weightTrend: WeekRecapTests.trend([
                            (WeekRecapTests.day(10, 11), 71.0), (WeekRecapTests.day(10, 25), 70.0),
                        ]),
                        weightRecords: try WeekRecapTests.weightRecords(on: [
                            WeekRecapTests.day(10, 13), WeekRecapTests.day(10, 17),
                            WeekRecapTests.day(10, 21), WeekRecapTests.day(10, 25),
                        ])))
                line = try #require(recap.topLine)
            }

            @Test("その週の日曜の実際の速さと、期限に間に合うペースを、文でなく値の行で並べること")
            func showsActualAndRequiredPace() {
                #expect(line.headline == "間に合うペースです")
                #expect(
                    line.detail
                        == .paceRows([
                            .init(label: "いまのペース", value: "−0.5 kg／週"),
                            .init(label: "期限に間に合うペース", value: "−0.2 kg／週"),
                        ]))
            }
        }

        @Suite("届かないとき")
        struct Behind {
            let line: WeekRecap.TopLine

            init() throws {
                let recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(10, 19), today: WeekRecapTests.day(10, 27),
                        weightTrend: WeekRecapTests.trend([
                            (WeekRecapTests.day(10, 11), 70.2), (WeekRecapTests.day(10, 25), 70.0),
                        ]),
                        weightRecords: try WeekRecapTests.weightRecords(on: [
                            WeekRecapTests.day(10, 13), WeekRecapTests.day(10, 17),
                            WeekRecapTests.day(10, 21), WeekRecapTests.day(10, 25),
                        ])))
                line = try #require(recap.topLine)
            }

            @Test("届かない量と、実際の速さと期限に間に合うペースの値の行を並べること")
            func showsShortfall() {
                #expect(line.headline == "このままだと期限に 1.2 kg 届きません")
                #expect(
                    line.detail
                        == .paceRows([
                            .init(label: "いまのペース", value: "−0.1 kg／週"),
                            .init(label: "期限に間に合うペース", value: "−0.2 kg／週"),
                        ]))
            }
        }

        @Suite("直近 14 日の体重の記録が少ないとき")
        struct FewWeightRecords {
            let line: WeekRecap.TopLine

            init() throws {
                let recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(10, 19), today: WeekRecapTests.day(10, 27),
                        weightTrend: WeekRecapTests.trend([
                            (WeekRecapTests.day(10, 11), 71.0), (WeekRecapTests.day(10, 25), 70.0),
                        ]),
                        weightRecords: try WeekRecapTests.weightRecords(on: [
                            WeekRecapTests.day(10, 13), WeekRecapTests.day(10, 21),
                            WeekRecapTests.day(10, 25),
                        ])))
                line = try #require(recap.topLine)
            }

            @Test("言い切らず、記録の日数を書くこと")
            func showsRecordDayCount() {
                #expect(line.headline == "間に合うかはまだわかりません")
                #expect(line.detail == .sentence("直近 14 日の体重の記録が 3 日なので、傾向が定まっていません。"))
            }
        }

        @Suite("目標を立てて 14 日たっていないとき")
        struct BeforeFourteenDays {
            let line: WeekRecap.TopLine

            init() throws {
                let recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(10, 5), today: WeekRecapTests.day(10, 13),
                        weightTrend: WeekRecapTests.trend([(WeekRecapTests.day(10, 11), 71.0)])))
                line = try #require(recap.topLine)
            }

            @Test("いつペースを出すかを書くこと")
            func showsWhenPaceAppears() {
                #expect(line.headline == "間に合うかはまだわかりません")
                #expect(line.detail == .sentence("目標を立てて 14 日たつと出ます。"))
            }
        }

        @Suite("休みが終わって 14 日たっていないとき")
        struct AfterRest {
            @Test("休みの終わりから数えることを書くこと")
            func countsFromEndOfRest() throws {
                let goal = try Goal.losing(
                    rests: [
                        .fixture(
                            from: WeekRecapTests.day(10, 20), until: WeekRecapTests.day(10, 27))
                    ])
                let recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(10, 26), today: WeekRecapTests.day(11, 3),
                        goals: [goal],
                        weightTrend: WeekRecapTests.trend([(WeekRecapTests.day(11, 1), 71.0)])))
                #expect(recap.topLine?.detail == .sentence("休みが終わって 14 日たつと出ます。"))
            }
        }

        @Suite("今週のとき")
        struct InProgress {
            let line: WeekRecap.TopLine

            init() throws {
                let recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(10, 13), today: WeekRecapTests.day(10, 13),
                        weightTrend: WeekRecapTests.trend([(WeekRecapTests.day(10, 13), 71.0)])))
                line = try #require(recap.topLine)
            }

            @Test("日曜でなく今日で判定すること")
            func judgesToday() {
                #expect(line.detail == .sentence("目標を立てて 14 日たつと出ます。"))
            }
        }

        @Suite("達成した週のとき")
        struct Achieved {
            let line: WeekRecap.TopLine

            init() throws {
                let goal = try Goal.losing(
                    achievement: .inTokyo(
                        on: WeekRecapTests.day(11, 8), judgedAt: "2026-11-08T07:10:00+09:00"))
                let recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(11, 2), today: WeekRecapTests.day(11, 10),
                        goals: [goal],
                        weightTrend: WeekRecapTests.trend([(WeekRecapTests.day(11, 8), 67.9)])))
                line = try #require(recap.topLine)
            }

            @Test("その週に起きたことを書くこと")
            func showsAchievement() {
                #expect(line.headline == "目標に届いた週です")
                #expect(line.detail == .sentence("11月8日に、体重の傾向が 68.0 kg に届きました。"))
            }
        }

        @Suite("達成した週のあとの週のとき")
        struct AfterAchievedWeek {
            static func achieved(closure: Goal.Closure?) throws -> Goal {
                try Goal.losing(
                    achievement: .inTokyo(
                        on: WeekRecapTests.day(11, 8), judgedAt: "2026-11-08T07:10:00+09:00"),
                    closure: closure)
            }

            static func topLine(of goal: Goal) throws -> WeekRecap.TopLine {
                let recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(11, 9), today: WeekRecapTests.day(11, 17),
                        goals: [goal],
                        weightTrend: WeekRecapTests.trend([(WeekRecapTests.day(11, 15), 68.1)])))
                return try #require(recap.topLine)
            }

            @Suite("次の目標をまだ選んでいなければ")
            struct NextGoalNotChosen {
                let line: WeekRecap.TopLine

                init() throws {
                    line = try AfterAchievedWeek.topLine(
                        of: try AfterAchievedWeek.achieved(closure: nil))
                }

                @Test("目標に届いていて、次の目標を選べることを書くこと")
                func showsReachedAndNextGoal() {
                    #expect(line.headline == "目標に届いています")
                    #expect(line.detail == .sentence("11月8日に、体重の傾向が 68.0 kg に届きました。次の目標を選べます。"))
                }
            }

            @Suite("次の目標に切り替えたあとなら")
            struct SwitchedLater {
                let line: WeekRecap.TopLine

                init() throws {
                    line = try AfterAchievedWeek.topLine(
                        of: try AfterAchievedWeek.achieved(
                            closure: Goal.Closure(
                                endedDay: WeekRecapTests.day(11, 20), nextGoalId: UUID(),
                                endReason: .switched)))
                }

                @Test("次の目標を選べることを書かないこと")
                func omitsNextGoal() {
                    #expect(line.headline == "目標に届いています")
                    #expect(line.detail == .sentence("11月8日に、体重の傾向が 68.0 kg に届きました。"))
                }
            }
        }

        @Suite("期限の日を含む週のとき")
        struct DeadlineWeek {
            let line: WeekRecap.TopLine

            init() throws {
                let goal = try Goal.losing(
                    deadlineConfirmation: .inTokyo(
                        weightTrendKilograms: 68.4, confirmedAt: "2026-12-25T07:10:00+09:00"))
                let recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(12, 21), today: WeekRecapTests.day(12, 29),
                        goals: [goal],
                        weightTrend: WeekRecapTests.trend([(WeekRecapTests.day(12, 27), 68.1)])))
                line = try #require(recap.topLine)
            }

            @Test("期限の日の結果を書くこと")
            func showsDeadlineResult() {
                #expect(line.headline == "期限の週です")
                #expect(line.detail == .sentence("12月24日の結果は、開始から −4.0 kg・目標まであと 0.4 kg でした。"))
            }
        }

        @Suite("維持の目標のとき")
        struct Maintaining {
            static func topLine(trend kilograms: Double) throws -> WeekRecap.TopLine {
                let recap = try #require(
                    try WeekRecapTests.recap(
                        weekOf: WeekRecapTests.day(10, 26), today: WeekRecapTests.day(11, 3),
                        goals: [.maintaining()],
                        weightTrend: WeekRecapTests.trend([
                            (WeekRecapTests.day(11, 1), kilograms)
                        ])))
                return try #require(recap.topLine)
            }

            @Suite("体重の傾向が幅に入っていれば")
            struct WithinBand {
                let line: WeekRecap.TopLine

                init() throws {
                    line = try Maintaining.topLine(trend: 65.3)
                }

                @Test("保てていると書くこと")
                func saysKept() {
                    #expect(line.headline == "保てています")
                    #expect(
                        line.detail == .sentence("体重の傾向は 65.3 kg で、65.0 kg ± 0.7 kg の範囲に入っています。"))
                }
            }

            @Suite("体重の傾向が保つ範囲から外れていれば")
            struct OutsideBand {
                let line: WeekRecap.TopLine

                init() throws {
                    line = try Maintaining.topLine(trend: 65.8)
                }

                @Test("外れていると書くこと")
                func saysOutside() {
                    #expect(line.headline == "保てていません")
                    #expect(
                        line.detail == .sentence("体重の傾向は 65.8 kg で、65.0 kg ± 0.7 kg の範囲から外れています。"))
                }
            }
        }
    }
}
