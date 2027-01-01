import Foundation
import NuToriCore
import Testing

@Suite("ウィジェットに渡す今日の様子")
struct TodayGlanceTests {
    static let today = CalendarDay(year: 2026, month: 10, day: 7)
    static let tomorrow = CalendarDay(year: 2026, month: 10, day: 8)

    static func glance(
        weightRecords: [WeightRecord] = [], meals: [MealCard] = [], withGoal: Bool = true
    ) throws -> TodayGlance {
        let goal = try Goal.maintaining(startedOn: CalendarDay(year: 2026, month: 10, day: 6))
        let guides = [
            DailyGuide(
                id: UUID(), goalId: goal.id, expenditureEstimateId: UUID(),
                effectiveDay: CalendarDay(year: 2026, month: 10, day: 6), energyKilocalories: 1850,
                proteinGrams: 130, fatGrams: 50, carbohydrateGrams: 220, limitHits: []),
            DailyGuide(
                id: UUID(), goalId: goal.id, expenditureEstimateId: UUID(),
                effectiveDay: tomorrow, energyKilocalories: 1700,
                proteinGrams: 120, fatGrams: 45, carbohydrateGrams: 200, limitHits: []),
        ]
        return TodayGlance(
            today: today, weightRecords: weightRecords, meals: meals,
            goals: withGoal ? [goal] : [], dailyGuides: withGoal ? guides : [])
    }

    static func againstGuide(
        _ lead: String, _ number: String, eaten: Double, guide: Double? = nil
    ) -> TodayGlance.Macro {
        TodayGlance.Macro(
            figure: EatenAgainstGuide.Remainder(lead: lead, number: number, unit: "g"),
            bar: TodayGlance.Bar(eatenFraction: eaten, guideFraction: guide))
    }

    static func eatenOnly(_ number: String) -> TodayGlance.Macro {
        TodayGlance.Macro(
            figure: EatenAgainstGuide.Remainder(lead: nil, number: number, unit: "g"), bar: nil)
    }

    static func meal(kilocalories: Double, protein: Double = 10, fat: Double = 10) throws
        -> MealCard
    {
        try .fixture(
            eatenAt: "2026-10-07T12:10:00+09:00", status: .estimated,
            nutrients: [
                .energyKcal: kilocalories, .proteinG: protein, .fatG: fat, .carbohydrateG: 55,
            ])
    }

    static func weighed(at instant: String) throws -> WeightRecord {
        try .manual(72.4, at: instant, in: "Asia/Tokyo")
    }

    @Suite("目安に届かない量を食べ、体重を量った日")
    struct BelowGuide {
        @Test("kcal と P・F・C のそれぞれに、目安までの残りと食べた割合を出し、量ったことを出すこと")
        func today() throws {
            let glance = try TodayGlanceTests.glance(
                weightRecords: [try TodayGlanceTests.weighed(at: "2026-10-07T07:12:00+09:00")],
                meals: [try TodayGlanceTests.meal(kilocalories: 925, protein: 26)])

            #expect(
                glance.glance(on: TodayGlanceTests.today)
                    == TodayGlance.Day(
                        remainingKilocalories: 925, eatenKilocalories: nil, hasWeightRecord: true,
                        macros: TodayGlance.Macros(
                            protein: TodayGlanceTests.againstGuide("あと", "104", eaten: 0.2),
                            fat: TodayGlanceTests.againstGuide("あと", "40", eaten: 0.2),
                            carbohydrate: TodayGlanceTests.againstGuide("あと", "165", eaten: 0.25))))
            #expect(
                glance.glance(on: TodayGlanceTests.today)?.remainder
                    == EatenAgainstGuide.Remainder(lead: "あと", number: "925", unit: "kcal"))
        }
    }

    @Suite("目安を超えて食べた日")
    struct OverGuide {
        @Test("超えた kcal と脂質に超えた量を出し、脂質の棒の中に目安の位置を付けること")
        func today() throws {
            let glance = try TodayGlanceTests.glance(
                meals: [try TodayGlanceTests.meal(kilocalories: 2000, protein: 26, fat: 100)])

            #expect(
                glance.glance(on: TodayGlanceTests.today)
                    == TodayGlance.Day(
                        remainingKilocalories: -150, eatenKilocalories: nil, hasWeightRecord: false,
                        macros: TodayGlance.Macros(
                            protein: TodayGlanceTests.againstGuide("あと", "104", eaten: 0.2),
                            fat: TodayGlanceTests.againstGuide("超過", "50", eaten: 1, guide: 0.5),
                            carbohydrate: TodayGlanceTests.againstGuide("あと", "165", eaten: 0.25))))
            #expect(
                glance.glance(on: TodayGlanceTests.today)?.remainder
                    == EatenAgainstGuide.Remainder(lead: "超過", number: "150", unit: "kcal"))
        }
    }

    @Suite("目標を立てる前の日")
    struct NoGuide {
        @Test("残りの代わりに食べた kcal と P・F・C の量を出し、棒は出さないこと")
        func today() throws {
            let glance = try TodayGlanceTests.glance(
                meals: [try TodayGlanceTests.meal(kilocalories: 2000, protein: 26)], withGoal: false
            )
            let day = glance.glance(on: TodayGlanceTests.today)

            #expect(
                day
                    == TodayGlance.Day(
                        remainingKilocalories: nil, eatenKilocalories: 2000, hasWeightRecord: false,
                        macros: TodayGlance.Macros(
                            protein: TodayGlanceTests.eatenOnly("26"),
                            fat: TodayGlanceTests.eatenOnly("10"),
                            carbohydrate: TodayGlanceTests.eatenOnly("55"))))
            #expect(
                day?.remainder
                    == EatenAgainstGuide.Remainder(lead: "食べた", number: "2,000", unit: "kcal"))
        }
    }

    @Suite("前の日にだけ体重を量り、食事をまだ記録していない日")
    struct NothingRecordedToday {
        @Test("空の棒と、目安をまるごと残りとして出し、量っていないことを出すこと")
        func today() throws {
            let glance = try TodayGlanceTests.glance(
                weightRecords: [try TodayGlanceTests.weighed(at: "2026-10-06T07:12:00+09:00")])

            #expect(
                glance.glance(on: TodayGlanceTests.today)
                    == TodayGlance.Day(
                        remainingKilocalories: 1850, eatenKilocalories: nil, hasWeightRecord: false,
                        macros: TodayGlance.Macros(
                            protein: TodayGlanceTests.againstGuide("あと", "130", eaten: 0),
                            fat: TodayGlanceTests.againstGuide("あと", "50", eaten: 0),
                            carbohydrate: TodayGlanceTests.againstGuide("あと", "220", eaten: 0))))
        }
    }

    @Suite("推定を待っている食事だけの日")
    struct AwaitingEstimation {
        @Test("食べた量が分からないので、残りを出さないこと")
        func today() throws {
            let glance = try TodayGlanceTests.glance(
                meals: [try .fixture(eatenAt: "2026-10-07T12:10:00+09:00", status: .estimating)])

            #expect(glance.glance(on: TodayGlanceTests.today)?.remainingKilocalories == nil)
        }
    }

    @Suite("日付が変わったとき")
    struct NextDay {
        @Test("空の棒と、次の日の目安をまるごと残りとして出し、量っていないことを出すこと")
        func nextDay() throws {
            let glance = try TodayGlanceTests.glance(
                weightRecords: [try TodayGlanceTests.weighed(at: "2026-10-07T07:12:00+09:00")],
                meals: [try TodayGlanceTests.meal(kilocalories: 2000, protein: 26)])

            #expect(
                glance.glance(on: TodayGlanceTests.tomorrow)
                    == TodayGlance.Day(
                        remainingKilocalories: 1700, eatenKilocalories: nil, hasWeightRecord: false,
                        macros: TodayGlance.Macros(
                            protein: TodayGlanceTests.againstGuide("あと", "120", eaten: 0),
                            fat: TodayGlanceTests.againstGuide("あと", "45", eaten: 0),
                            carbohydrate: TodayGlanceTests.againstGuide("あと", "200", eaten: 0))))
        }

        @Test("前の日と、2日より先の日には何も出さないこと")
        func nothingOutsideTwoDays() throws {
            let glance = try TodayGlanceTests.glance(
                meals: [try TodayGlanceTests.meal(kilocalories: 925, protein: 26)])

            #expect(glance.glance(on: TodayGlanceTests.today.advanced(by: -1)) == nil)
            #expect(glance.glance(on: TodayGlanceTests.today.advanced(by: 2)) == nil)
        }
    }

    @Suite("アプリが書き、ウィジェットが読むとき")
    struct Stored {
        @Test("書いたものを読むと、同じ中身になること")
        func roundTrips() throws {
            let glance = try TodayGlanceTests.glance(
                weightRecords: [try TodayGlanceTests.weighed(at: "2026-10-07T07:12:00+09:00")],
                meals: [try TodayGlanceTests.meal(kilocalories: 925, protein: 26)])

            let read = try JSONDecoder().decode(
                TodayGlance.self, from: try JSONEncoder().encode(glance))

            #expect(read == glance)
        }

        @Test("P・F・C を渡していなかった版が書いた形を、P・F・C の無い日として読めること")
        func readsStoredShape() throws {
            let stored = """
                {
                  "day": { "year": 2026, "month": 10, "day": 7 },
                  "today": {
                    "arcs": { "protein": 0.1, "fat": 0.225, "carbohydrate": 0.175 },
                    "exceedsDailyGuide": false,
                    "remainingKilocalories": 925,
                    "hasWeightRecord": true
                  },
                  "nextDay": {
                    "exceedsDailyGuide": false,
                    "remainingKilocalories": 1700,
                    "hasWeightRecord": false
                  }
                }
                """

            let glance = try JSONDecoder().decode(TodayGlance.self, from: Data(stored.utf8))

            #expect(
                glance.glance(on: TodayGlanceTests.today)
                    == TodayGlance.Day(
                        remainingKilocalories: 925, eatenKilocalories: nil, hasWeightRecord: true,
                        macros: nil))
            #expect(
                glance.glance(on: TodayGlanceTests.tomorrow)
                    == TodayGlance.Day(
                        remainingKilocalories: 1700, eatenKilocalories: nil, hasWeightRecord: false,
                        macros: nil))
        }
    }
}
