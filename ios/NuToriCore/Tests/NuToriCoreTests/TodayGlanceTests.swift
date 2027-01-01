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
        _ standing: GuideStanding, _ amount: Int, of nutrient: Nutrient, eaten: Double,
        guide: Double? = nil
    ) -> TodayGlance.Macro {
        TodayGlance.Macro(
            figure: EatenAgainstGuide.Remainder(
                standing: standing, amount: amount, of: nutrient),
            bar: TodayGlance.Bar(eatenFraction: eaten, guideFraction: guide))
    }

    static func eatenOnly(_ grams: Int, of nutrient: Nutrient) -> TodayGlance.Macro {
        TodayGlance.Macro(
            figure: EatenAgainstGuide.Remainder(standing: nil, amount: grams, of: nutrient),
            bar: nil)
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
                        remainder: .init(standing: .below, amount: 925, of: .energyKcal),
                        hasWeightRecord: true,
                        macros: TodayGlance.Macros(
                            protein: TodayGlanceTests.againstGuide(
                                .below, 104, of: .proteinG, eaten: 0.2),
                            fat: TodayGlanceTests.againstGuide(.below, 40, of: .fatG, eaten: 0.2),
                            carbohydrate: TodayGlanceTests.againstGuide(
                                .below, 165, of: .carbohydrateG, eaten: 0.25))))
            #expect(
                glance.glance(on: TodayGlanceTests.today)?.remainder.text
                    == "あと 925 kcal")
        }
    }

    @Suite("目安を超えて食べた日")
    struct OverGuide {
        @Test("超えた kcal と脂質に超えた量を出し、脂質の棒の中に目安の位置を付けること")
        func today() throws {
            let glance = try TodayGlanceTests.glance(
                meals: [try TodayGlanceTests.meal(kilocalories: 2100, protein: 26, fat: 100)])

            #expect(
                glance.glance(on: TodayGlanceTests.today)
                    == TodayGlance.Day(
                        remainder: .init(standing: .over, amount: 250, of: .energyKcal),
                        hasWeightRecord: false,
                        macros: TodayGlance.Macros(
                            protein: TodayGlanceTests.againstGuide(
                                .below, 104, of: .proteinG, eaten: 0.2),
                            fat: TodayGlanceTests.againstGuide(
                                .over, 50, of: .fatG, eaten: 1, guide: 0.5),
                            carbohydrate: TodayGlanceTests.againstGuide(
                                .below, 165, of: .carbohydrateG, eaten: 0.25))))
            #expect(
                glance.glance(on: TodayGlanceTests.today)?.remainder.text
                    == "超過 250 kcal")
        }
    }

    @Suite("kcal が幅の中で、脂質が目安より多い日")
    struct MetGuide {
        @Test("kcal は「目安どおり」と食べた量、脂質は語の無い量にし、脂質の棒の中の目安の位置は残すこと")
        func today() throws {
            let day = try #require(
                try TodayGlanceTests.glance(
                    meals: [try TodayGlanceTests.meal(kilocalories: 2000, protein: 130, fat: 100)]
                ).glance(on: TodayGlanceTests.today))

            #expect(day.remainder.text == "目安どおり 2,000 kcal")
            #expect(day.macros?.protein.figure.text == "届いた 130 g")
            #expect(day.macros?.fat.figure.text == "100 g")
            #expect(day.macros?.fat.figure.standing == .met)
            #expect(day.macros?.fat.bar?.guideFraction == 0.5)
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
                        remainder: .init(standing: nil, amount: 2000, of: .energyKcal),
                        hasWeightRecord: false,
                        macros: TodayGlance.Macros(
                            protein: TodayGlanceTests.eatenOnly(26, of: .proteinG),
                            fat: TodayGlanceTests.eatenOnly(10, of: .fatG),
                            carbohydrate: TodayGlanceTests.eatenOnly(55, of: .carbohydrateG))))
            #expect(
                day?.remainder.text
                    == "食べた 2,000 kcal")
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
                        remainder: .init(standing: .below, amount: 1850, of: .energyKcal),
                        hasWeightRecord: false,
                        macros: TodayGlance.Macros(
                            protein: TodayGlanceTests.againstGuide(
                                .below, 130, of: .proteinG, eaten: 0),
                            fat: TodayGlanceTests.againstGuide(.below, 50, of: .fatG, eaten: 0),
                            carbohydrate: TodayGlanceTests.againstGuide(
                                .below, 220, of: .carbohydrateG, eaten: 0))))
        }
    }

    @Suite("推定を待っている食事だけの日")
    struct AwaitingEstimation {
        @Test("食べた量が分からないので、残りを出さないこと")
        func today() throws {
            let glance = try TodayGlanceTests.glance(
                meals: [try .fixture(eatenAt: "2026-10-07T12:10:00+09:00", status: .estimating)])

            #expect(glance.glance(on: TodayGlanceTests.today)?.remainder.text == "— kcal")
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
                        remainder: .init(standing: .below, amount: 1700, of: .energyKcal),
                        hasWeightRecord: false,
                        macros: TodayGlance.Macros(
                            protein: TodayGlanceTests.againstGuide(
                                .below, 120, of: .proteinG, eaten: 0),
                            fat: TodayGlanceTests.againstGuide(.below, 45, of: .fatG, eaten: 0),
                            carbohydrate: TodayGlanceTests.againstGuide(
                                .below, 200, of: .carbohydrateG, eaten: 0))))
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
                        remainder: .init(standing: .below, amount: 925, of: .energyKcal),
                        hasWeightRecord: true,
                        macros: nil))
            #expect(
                glance.glance(on: TodayGlanceTests.tomorrow)
                    == TodayGlance.Day(
                        remainder: .init(standing: .below, amount: 1700, of: .energyKcal),
                        hasWeightRecord: false,
                        macros: nil))
        }

        @Test("残りと超えた量を数で書いていた版の中身を、語と判定をそろえて読めること")
        func readsNumbersWrittenBeforeRemainder() throws {
            let stored = """
                {
                  "day": { "year": 2026, "month": 10, "day": 7 },
                  "today": {
                    "remainingKilocalories": -250,
                    "hasWeightRecord": true,
                    "macros": {
                      "protein": {
                        "figure": { "lead": "あと", "number": "21", "unit": "g" },
                        "bar": { "eatenFraction": 0.82 }
                      },
                      "fat": {
                        "figure": { "lead": "超過", "number": "12", "unit": "g" },
                        "bar": { "eatenFraction": 1, "guideFraction": 0.81 }
                      },
                      "carbohydrate": {
                        "figure": { "number": "126", "unit": "g" }
                      }
                    }
                  },
                  "nextDay": { "eatenKilocalories": 1006, "hasWeightRecord": false }
                }
                """

            let glance = try JSONDecoder().decode(TodayGlance.self, from: Data(stored.utf8))

            let today = try #require(glance.glance(on: TodayGlanceTests.today))
            #expect(today.remainder.text == "超過 250 kcal")
            #expect(today.remainder.standing == .over)
            #expect(today.macros?.protein.figure.standing == .below)
            #expect(today.macros?.fat.figure.standing == .over)
            #expect(today.macros?.carbohydrate.figure.standing == nil)
            #expect(
                glance.glance(on: TodayGlanceTests.tomorrow)?.remainder.text == "食べた 1,006 kcal")
        }
    }
}
