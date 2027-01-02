import Foundation
import NuToriCore
import Testing

@Suite("直近7日の平均")
struct RecentDaysAverageTests {
    static let today = CalendarDay(year: 2026, month: 10, day: 20)

    static func day(_ daysAgo: Int, kilocalories: Double?, guide: Int? = 1600) throws
        -> Timeline.Day
    {
        let meals = try kilocalories.map {
            [try MealCard.fixture(status: .estimated, nutrients: [.energyKcal: $0])]
        }
        return Timeline.Day(
            day: today.advanced(by: -daysAgo), isToday: daysAgo == 0, items: [],
            food: DayFood(meals: meals ?? []),
            dailyGuide: guide.map {
                DailyGuide(
                    id: UUID(), goalId: UUID(), expenditureEstimateId: UUID(),
                    effectiveDay: today.advanced(by: -30), energyKilocalories: $0,
                    proteinGrams: 100, fatGrams: 45, carbohydrateGrams: 200, limitHits: [])
            })
    }

    static func average(_ kilocaloriesByDaysAgo: [Int: Double], guide: Int? = 1600) throws
        -> RecentDaysAverage?
    {
        RecentDaysAverage(
            days: try (0...10).reversed().map {
                try day($0, kilocalories: kilocaloriesByDaysAgo[$0], guide: guide)
            }, today: today)
    }

    @Suite("7日のうち5日だけ記録したとき")
    struct PartlyRecorded {
        @Test("記録の無い日を 0 と数えず、記録した日だけの平均を日数とともに出すこと")
        func averagesRecordedDays() throws {
            let average = try #require(
                try RecentDaysAverageTests.average([1: 1600, 2: 1650, 4: 1620, 5: 1610, 7: 1640]))

            #expect(average.title == "直近7日のうち記録した5日の平均")
            #expect(average.kilocalories == "1,624 kcal")
            #expect(average.comparison == "目安どおり")
        }
    }

    @Suite("7日とも記録したとき")
    struct AllRecorded {
        @Test("今日と8日前を入れずに、7日の平均を出すこと")
        func averagesSevenDays() throws {
            var kilocalories = Dictionary(uniqueKeysWithValues: (1...7).map { ($0, 1600.0) })
            kilocalories[0] = 9000
            kilocalories[8] = 9000
            let average = try #require(try RecentDaysAverageTests.average(kilocalories))

            #expect(average.title == "直近7日の平均")
            #expect(average.kilocalories == "1,600 kcal")
        }
    }

    @Suite("平均が目安から外れたとき")
    struct OutsideBand {
        @Test("5% ちょうどまでは「目安どおり」にすること")
        func includesEdges() throws {
            #expect(
                try RecentDaysAverageTests.average([1: 1680, 2: 1680])?.comparison == "目安どおり")
            #expect(
                try RecentDaysAverageTests.average([1: 1520, 2: 1520])?.comparison == "目安どおり")
        }

        @Test("5% を超えて多ければ、目安からの差を「多い」と出すこと")
        func tellsMore() throws {
            #expect(
                try RecentDaysAverageTests.average([1: 1720, 2: 1720])?.comparison
                    == "目安より 120 kcal 多い")
            #expect(
                try RecentDaysAverageTests.average([1: 1681, 2: 1681])?.comparison
                    == "目安より 81 kcal 多い")
        }

        @Test("5% を超えて少なければ、目安からの差を「少ない」と出すこと")
        func tellsLess() throws {
            #expect(
                try RecentDaysAverageTests.average([1: 1480, 2: 1480])?.comparison
                    == "目安より 120 kcal 少ない")
        }

        @Test("目安が 1,200 kcal に近くても、1日の判定の下限を当てないこと")
        func ignoresDailyMinimum() throws {
            #expect(
                try RecentDaysAverageTests.average([1: 1190, 2: 1190], guide: 1250)?.comparison
                    == "目安どおり")
        }
    }

    @Suite("目安が日によって違うとき")
    struct GuideChanges {
        @Test("平均に入れた日の目安の平均と比べること")
        func comparesWithAverageGuide() throws {
            let average = RecentDaysAverage(
                days: [
                    try RecentDaysAverageTests.day(3, kilocalories: nil, guide: 3000),
                    try RecentDaysAverageTests.day(2, kilocalories: 1800, guide: 1600),
                    try RecentDaysAverageTests.day(1, kilocalories: 1800, guide: 1700),
                ], today: RecentDaysAverageTests.today)

            #expect(average?.comparison == "目安より 150 kcal 多い")
        }

        @Test("平均に入れた日のどれかに目安が無ければ、kcal だけを出すこと")
        func omitsComparisonWithoutGuide() throws {
            let average = try #require(
                RecentDaysAverage(
                    days: [
                        try RecentDaysAverageTests.day(2, kilocalories: 1800, guide: nil),
                        try RecentDaysAverageTests.day(1, kilocalories: 1600, guide: 1600),
                    ], today: RecentDaysAverageTests.today))

            #expect(average.kilocalories == "1,700 kcal")
            #expect(average.comparison == nil)
        }
    }

    @Suite("記録した日が2日に満たないとき")
    struct TooFewDays {
        @Test("何も出さないこと")
        func showsNothing() throws {
            #expect(try RecentDaysAverageTests.average([1: 1600, 8: 1600]) == nil)
        }
    }

    @Suite("食べた量の一部が分からない日があるとき")
    struct PartlyKnownDay {
        static func snapshot(addingYesterday meal: MealCard) throws -> TimelineSnapshot {
            try .fixture(
                meals: try ["2026-10-30", "2026-10-31", "2026-11-01"].map {
                    try .fixture(
                        eatenAt: "\($0)T07:30:00+09:00", status: .estimated,
                        nutrients: [.energyKcal: $0 == "2026-11-01" ? 400 : 1600])
                } + [meal])
        }

        @Test("推定を待つ食事のある日を、平均に入れないこと")
        func excludesPendingDay() throws {
            let snapshot = try Self.snapshot(
                addingYesterday: .fixture(
                    eatenAt: "2026-11-01T19:30:00+09:00", status: .estimating))

            #expect(snapshot.recentDaysAverage?.kilocalories == "1,600 kcal")
        }

        @Test("量の分からない材料のある日を、平均に入れないこと")
        func excludesLowerBoundDay() throws {
            let snapshot = try Self.snapshot(
                addingYesterday: .fixture(
                    eatenAt: "2026-11-01T19:30:00+09:00", status: .estimated, nutrients: [:]))

            #expect(snapshot.recentDaysAverage?.kilocalories == "1,600 kcal")
        }
    }

    @Suite("記録を取りに行っているあいだ")
    struct Pulling {
        static func snapshot(completeFrom: CalendarDay) throws -> TimelineSnapshot {
            try .fixture(
                meals: try ["2026-10-26", "2026-10-31", "2026-11-01"].map {
                    try .fixture(
                        eatenAt: "\($0)T12:00:00+09:00", status: .estimated,
                        nutrients: [.energyKcal: 1600])
                },
                initialPull: .recentDays(
                    completeFrom: completeFrom,
                    startedDay: CalendarDay(year: 2026, month: 10, day: 1)))
        }

        @Test("7日分がそろっていなければ、足りない日を記録なしと数えた平均を出さないこと")
        func waitsForSevenDays() throws {
            let snapshot = try Self.snapshot(
                completeFrom: CalendarDay(year: 2026, month: 10, day: 27))

            #expect(snapshot.recentDaysAverage == nil)
        }

        @Test("7日分がそろえば、平均を出すこと")
        func averagesCompleteDays() throws {
            let snapshot = try Self.snapshot(
                completeFrom: CalendarDay(year: 2026, month: 10, day: 26))

            #expect(snapshot.recentDaysAverage?.title == "直近7日のうち記録した3日の平均")
        }
    }
}
