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

    static func meal(kilocalories: Double) throws -> MealCard {
        try .fixture(
            eatenAt: "2026-10-07T12:10:00+09:00", status: .estimated,
            nutrients: [
                .energyKcal: kilocalories, .proteinG: 10, .fatG: 10, .carbohydrateG: 17.5,
            ])
    }

    static func weighed(at instant: String) throws -> WeightRecord {
        try .manual(72.4, at: instant, in: "Asia/Tokyo")
    }

    @Suite("目安に届かない量を食べ、体重を量った日")
    struct BelowGuide {
        @Test("今日の丸を食べた分だけ進め、目安から食べた kcal を引いた残りと、量ったことを出すこと")
        func ringOfToday() throws {
            let glance = try TodayGlanceTests.glance(
                weightRecords: [try TodayGlanceTests.weighed(at: "2026-10-07T07:12:00+09:00")],
                meals: [try TodayGlanceTests.meal(kilocalories: 925)])

            #expect(
                glance.ring(on: TodayGlanceTests.today)
                    == TodayGlance.Ring(
                        arcs: DayRing.Arcs(protein: 0.1, fat: 0.225, carbohydrate: 0.175),
                        exceedsDailyGuide: false, remainingKilocalories: 925,
                        eatenKilocalories: nil,
                        hasWeightRecord: true))
            #expect(
                glance.ring(on: TodayGlanceTests.today)?.remainder
                    == EatenAgainstGuide.Remainder(lead: "あと", number: "925", unit: "kcal"))
        }
    }

    @Suite("目安を超えて食べた日")
    struct OverGuide {
        @Test("丸を一周で止めて超えた印を付け、残りを超えた分だけ負にすること")
        func ringOfToday() throws {
            let glance = try TodayGlanceTests.glance(
                meals: [try TodayGlanceTests.meal(kilocalories: 2000)])

            #expect(
                glance.ring(on: TodayGlanceTests.today)
                    == TodayGlance.Ring(
                        arcs: DayRing.Arcs(protein: 0.2, fat: 0.45, carbohydrate: 0.35),
                        exceedsDailyGuide: true, remainingKilocalories: -150,
                        eatenKilocalories: nil,
                        hasWeightRecord: false))
            #expect(
                glance.ring(on: TodayGlanceTests.today)?.remainder
                    == EatenAgainstGuide.Remainder(lead: "超過", number: "150", unit: "kcal"))
        }
    }

    @Suite("目標を立てる前の日")
    struct NoGuide {
        @Test("P・F・C の割合で一周し、残りの代わりに食べた kcal を出すこと")
        func ringOfToday() throws {
            let glance = try TodayGlanceTests.glance(
                meals: [try TodayGlanceTests.meal(kilocalories: 2000)], withGoal: false)
            let ring = glance.ring(on: TodayGlanceTests.today)

            #expect(
                ring
                    == TodayGlance.Ring(
                        arcs: DayRing.Arcs(protein: 0.2, fat: 0.45, carbohydrate: 0.35),
                        exceedsDailyGuide: false, remainingKilocalories: nil,
                        eatenKilocalories: 2000, hasWeightRecord: false))
            #expect(
                ring?.remainder
                    == EatenAgainstGuide.Remainder(lead: "食べた", number: "2,000", unit: "kcal"))
        }
    }

    @Suite("前の日にだけ体重を量り、食事をまだ記録していない日")
    struct NothingRecordedToday {
        @Test("空の丸に、目安をまるごと残りとして出し、量っていないことを出すこと")
        func ringOfToday() throws {
            let glance = try TodayGlanceTests.glance(
                weightRecords: [try TodayGlanceTests.weighed(at: "2026-10-06T07:12:00+09:00")])

            #expect(
                glance.ring(on: TodayGlanceTests.today)
                    == TodayGlance.Ring(
                        arcs: nil, exceedsDailyGuide: false, remainingKilocalories: 1850,
                        eatenKilocalories: nil,
                        hasWeightRecord: false))
        }
    }

    @Suite("推定を待っている食事だけの日")
    struct AwaitingEstimation {
        @Test("食べた量が分からないので、残りを出さないこと")
        func ringOfToday() throws {
            let glance = try TodayGlanceTests.glance(
                meals: [try .fixture(eatenAt: "2026-10-07T12:10:00+09:00", status: .estimating)])

            #expect(glance.ring(on: TodayGlanceTests.today)?.remainingKilocalories == nil)
        }
    }

    @Suite("日付が変わったとき")
    struct NextDay {
        @Test("空の丸に、次の日の目安をまるごと残りとして出し、量っていないことを出すこと")
        func ringOfNextDay() throws {
            let glance = try TodayGlanceTests.glance(
                weightRecords: [try TodayGlanceTests.weighed(at: "2026-10-07T07:12:00+09:00")],
                meals: [try TodayGlanceTests.meal(kilocalories: 2000)])

            #expect(
                glance.ring(on: TodayGlanceTests.tomorrow)
                    == TodayGlance.Ring(
                        arcs: nil, exceedsDailyGuide: false, remainingKilocalories: 1700,
                        eatenKilocalories: nil,
                        hasWeightRecord: false))
        }

        @Test("前の日と、2日より先の日には丸を出さないこと")
        func noRingOutsideTwoDays() throws {
            let glance = try TodayGlanceTests.glance(
                meals: [try TodayGlanceTests.meal(kilocalories: 925)])

            #expect(glance.ring(on: TodayGlanceTests.today.advanced(by: -1)) == nil)
            #expect(glance.ring(on: TodayGlanceTests.today.advanced(by: 2)) == nil)
        }
    }

    @Suite("アプリが書き、ウィジェットが読むとき")
    struct Stored {
        @Test("書いたものを読むと、同じ丸を出すこと")
        func roundTrips() throws {
            let glance = try TodayGlanceTests.glance(
                weightRecords: [try TodayGlanceTests.weighed(at: "2026-10-07T07:12:00+09:00")],
                meals: [try TodayGlanceTests.meal(kilocalories: 925)])

            let read = try JSONDecoder().decode(
                TodayGlance.self, from: try JSONEncoder().encode(glance))

            #expect(read == glance)
        }

        @Test("前の版が書いた形を読めること")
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
                glance.ring(on: TodayGlanceTests.today)
                    == TodayGlance.Ring(
                        arcs: DayRing.Arcs(protein: 0.1, fat: 0.225, carbohydrate: 0.175),
                        exceedsDailyGuide: false, remainingKilocalories: 925,
                        eatenKilocalories: nil,
                        hasWeightRecord: true))
            #expect(
                glance.ring(on: TodayGlanceTests.tomorrow)
                    == TodayGlance.Ring(
                        arcs: nil, exceedsDailyGuide: false, remainingKilocalories: 1700,
                        eatenKilocalories: nil,
                        hasWeightRecord: false))
        }
    }
}
