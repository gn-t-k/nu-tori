import Foundation
import NuToriCore
import Testing

@Suite("2週間のまとめ")
struct TwoWeekSummaryTests {
    static let today = TimelineSnapshot.fixtureToday

    static let meal: [Nutrient: Double] = [
        .energyKcal: 800, .proteinG: 40, .fatG: 20, .carbohydrateG: 100, .fiberG: 5, .ironMg: 2,
    ]

    static func card(
        _ daysAgo: Int, at time: String = "12:00", dish name: String = "定食",
        _ ingredients: [Ingredient]
    ) throws -> MealCard {
        let instant = "\(today.advanced(by: -daysAgo).yearMonthDay)T\(time):00+09:00"
        let meal = try Meal.fixture(eatenAt: instant, sentAt: instant)
        let dish = Dish.fixture(mealId: meal.id, name: name)
        return MealCard(
            meal: meal, status: .estimated, recordedOnThisDevice: true, dishes: [dish],
            ingredients: ingredients.enumerated().map { index, ingredient in
                .fixture(
                    dishId: dish.id, quantity: ingredient.quantity, positionInDish: index,
                    nutrientSource: ingredient.nutrientSource, nutrients: ingredient.nutrients)
            }, dishEstimationStatuses: [:], unsentDishWrites: [:])
    }

    static func average(_ snapshot: TimelineSnapshot) throws -> TwoWeekAverage {
        guard case .average(let average) = try #require(snapshot.twoWeekSummary) else {
            throw NoAverage()
        }
        return average
    }

    static func average(ofEachDay ingredients: [Ingredient]) throws -> TwoWeekAverage {
        try average(.fixture(meals: try (1...4).map { try card($0, ingredients) }))
    }

    struct NoAverage: Error {}

    @Suite("全部書けた日が4日あるとき")
    struct FourDays {
        let average: TwoWeekAverage

        init() throws {
            let meals = try [1, 3, 8, 14].map {
                try card($0, [.fixture(nutrients: TwoWeekSummaryTests.meal)])
            }
            let outside = try [0, 15].map {
                try card($0, [.fixture(nutrients: [.energyKcal: 9000])])
            }
            average = try TwoWeekSummaryTests.average(.fixture(meals: meals + outside))
        }

        @Test("今日と15日前を入れずに、1日の平均を日数とともに出すこと")
        func averages() {
            #expect(average.dayCount == 4)
            #expect(average.kilocalories == "800 kcal")
            #expect(average.fiber.text == "5.0 g")
        }

        @Test("目標が無ければ、目安と比べずに量だけを出すこと")
        func omitsGuide() {
            #expect(average.comparison == nil)
            #expect(average.protein.text == "40 g")
            #expect(average.protein.filledFraction == nil)
        }

        @Test("国の基準は、男性と女性の両方を持つこと")
        func hasBothReferences() {
            #expect(average.fiber.reference?.male == "20〜22 g 以上")
            #expect(average.fiber.reference?.female == "17〜18 g 以上")
        }
    }

    @Suite("全部書けた日が4日に満たないとき")
    struct TooFewDays {
        @Test("平均の代わりに、今の日数を返すこと")
        func tellsDayCount() throws {
            let snapshot = try TimelineSnapshot.fixture(
                meals: try (1...3).map {
                    try card($0, [.fixture(nutrients: TwoWeekSummaryTests.meal)])
                })

            #expect(snapshot.twoWeekSummary == .collecting(fullyRecordedDayCount: 3))
        }

        @Test("推定を待つ食事のある日と、P・F・C の分からない食事のある日を数えないこと")
        func excludesUnknownDays() throws {
            let waiting = try MealCard.fixture(
                eatenAt: "2026-11-01T19:30:00+09:00", status: .estimating)
            let snapshot = try TimelineSnapshot.fixture(
                meals: try (1...4).map {
                    try card($0, [.fixture(nutrients: TwoWeekSummaryTests.meal)])
                } + [waiting, try card(2, [.fixture(nutrients: [.energyKcal: 100])])])

            #expect(snapshot.twoWeekSummary == .collecting(fullyRecordedDayCount: 2))
        }
    }

    @Suite("目標があるとき")
    struct WithGoal {
        static func average(energyGuide: Int) throws -> TwoWeekAverage {
            let goal = try Goal.losing(startedOn: TwoWeekSummaryTests.today.advanced(by: -30))
            return try TwoWeekSummaryTests.average(
                .fixture(
                    meals: try (1...4).map {
                        try card($0, [.fixture(nutrients: TwoWeekSummaryTests.meal)])
                    }, goals: [goal],
                    dailyGuides: [
                        DailyGuide(
                            id: UUID(), goalId: goal.id, expenditureEstimateId: UUID(),
                            effectiveDay: goal.startedDay, energyKilocalories: energyGuide,
                            proteinGrams: 80, fatGrams: 10, carbohydrateGrams: 200, limitHits: [])
                    ]))
        }

        @Test("5% ちょうどまでは「目安どおり」、超えて外れたら差を出すこと")
        func comparesEnergy() throws {
            #expect(try Self.average(energyGuide: 840).comparison == "目安どおり")
            #expect(try Self.average(energyGuide: 1000).comparison == "目安より 200 kcal 少ない")
            #expect(try Self.average(energyGuide: 700).comparison == "目安より 100 kcal 多い")
        }

        @Test("たんぱく質・脂質・炭水化物は、平均と目安と、目安までの棒の長さを出すこと")
        func comparesMacros() throws {
            let average = try Self.average(energyGuide: 840)

            #expect(average.protein.text == "40 / 80 g")
            #expect(average.protein.filledFraction == 0.5)
            #expect(average.fat.filledFraction == 1)
        }
    }

    @Suite("値の分からない材料があるとき")
    struct UnknownIngredients {
        static func ingredients(unknownKilocalories: Double) -> [Ingredient] {
            [
                .fixture(
                    nutrientSource: .foodComposition(foodNumber: "06182"),
                    nutrients: TwoWeekSummaryTests.meal),
                .fixture(
                    nutrientSource: .estimated,
                    nutrients: [
                        .energyKcal: unknownKilocalories, .proteinG: 0, .fatG: 0,
                        .carbohydrateG: 0, .fiberG: 0,
                    ]),
            ]
        }

        @Test("カロリーの2割までなら、分かる分に「以上」を付けること")
        func atLeast() throws {
            let average = try average(ofEachDay: Self.ingredients(unknownKilocalories: 200))
            let iron = try #require(average.micronutrients.minerals.first { $0.name == "鉄" })

            #expect(iron.text == "2.0 mg 以上")
            #expect(average.fiber.text == "5.0 g")
            #expect(
                average.micronutrients.foods.map(\.text) == ["100 g 以上", "0 g 以上", "4日のうち 0日 以上"])
        }

        @Test("カロリーの2割を超えたら、量も多くとれた料理も出さず「不明」にすること")
        func unknown() throws {
            let average = try average(ofEachDay: Self.ingredients(unknownKilocalories: 201))
            let iron = try #require(average.micronutrients.minerals.first { $0.name == "鉄" })

            #expect(iron.text == "不明")
            #expect(iron.topDishes.isEmpty)
            #expect(!average.micronutrients.hasKnownAmounts)
            #expect(average.micronutrients.foods.map(\.text) == ["不明", "不明", "不明"])
            #expect(average.fiber.text == "5.0 g")
        }
    }

    @Suite("食べたもの")
    struct Foods {
        @Test("野菜と果物は1日の量、魚介は食べた日の数を出すこと")
        func countsFoods() throws {
            func food(_ number: String, grams: Double) -> Ingredient {
                .fixture(
                    quantity: grams, nutrientSource: .foodComposition(foodNumber: number),
                    nutrients: [.energyKcal: 50, .proteinG: 1, .fatG: 1, .carbohydrateG: 1])
            }
            let average = try average(
                .fixture(
                    meals: try (1...4).map { try card($0, [food("06182", grams: 200)]) } + [
                        try card(1, at: "19:00", [food("10173", grams: 80)]),
                        try card(1, at: "20:00", [food("10173", grams: 80)]),
                        try card(2, at: "19:00", [food("07148", grams: 100)]),
                    ]))

            #expect(average.micronutrients.foods.map(\.name) == ["野菜", "果物", "魚介を食べた日"])
            #expect(average.micronutrients.foods.map(\.text) == ["200 g", "25 g", "4日のうち 1日"])
            #expect(average.micronutrients.note?.contains("以上") != true)
        }
    }

    @Suite("多くとれた料理")
    struct TopDishes {
        @Test("同じ名前の料理をまとめ、量の多い順に3つまで、0 の料理を除いて出すこと")
        func listsTopDishes() throws {
            func dish(_ daysAgo: Int, at time: String, _ name: String, iron: Double) throws
                -> MealCard
            {
                try card(
                    daysAgo, at: time, dish: name,
                    [
                        .fixture(nutrients: [
                            .energyKcal: 500, .proteinG: 1, .fatG: 1, .carbohydrateG: 1,
                            .ironMg: iron,
                        ])
                    ])
            }
            let average = try average(
                .fixture(
                    meals: [
                        try dish(1, at: "12:00", "レバニラ", iron: 5),
                        try dish(2, at: "12:00", "納豆", iron: 3),
                        try dish(3, at: "12:00", "納豆", iron: 3),
                        try dish(4, at: "12:00", "水", iron: 0),
                        try dish(4, at: "19:00", "お茶", iron: 0.001),
                        try dish(1, at: "19:00", "あさり汁", iron: 4),
                        try dish(2, at: "19:00", "ご飯", iron: 0.5),
                    ]))
            let iron = try #require(average.micronutrients.minerals.first { $0.name == "鉄" })

            #expect(
                iron.topDishes.map { "\($0.name) \($0.text)" } == [
                    "納豆 2回で 6.0 mg", "レバニラ 1回で 5.0 mg", "あさり汁 1回で 4.0 mg",
                ])
        }
    }

    @Suite("記録を取りに行っているあいだ")
    struct Pulling {
        static func snapshot(completeFrom: CalendarDay) throws -> TimelineSnapshot {
            try .fixture(
                meals: try (1...4).map {
                    try card($0, [.fixture(nutrients: TwoWeekSummaryTests.meal)])
                },
                initialPull: .recentDays(
                    completeFrom: completeFrom,
                    startedDay: CalendarDay(year: 2026, month: 9, day: 1)))
        }

        @Test("いつもの食事を知るのに比べる日までそろっていなければ、まとめを出さないこと")
        func waits() throws {
            let snapshot = try Self.snapshot(
                completeFrom: CalendarDay(year: 2026, month: 9, day: 29))

            #expect(snapshot.twoWeekSummary == nil)
        }

        @Test("比べる日までそろえば、まとめを出すこと")
        func summarizes() throws {
            let snapshot = try Self.snapshot(
                completeFrom: CalendarDay(year: 2026, month: 9, day: 28))

            #expect(snapshot.twoWeekSummary != nil)
        }
    }

    @Suite("晩ごはんの書き忘れが多いと答えたとき")
    struct ForgottenDinner {
        @Test("晩ごはんの無い日を、平均に入れないこと")
        func excludesDaysWithoutDinner() throws {
            let snapshot = try TimelineSnapshot.fixture(
                meals: try (1...4).map {
                    try card($0, [.fixture(nutrients: TwoWeekSummaryTests.meal)])
                } + [try card(1, at: "19:00", [.fixture(nutrients: TwoWeekSummaryTests.meal)])],
                missingMealQuestions: [
                    MissingMealQuestion(
                        id: UUID(), slot: .dinner, askedDay: TwoWeekSummaryTests.today,
                        missingDayCount: 5, answer: .forgotten)
                ])

            #expect(snapshot.twoWeekSummary == .collecting(fullyRecordedDayCount: 1))
        }
    }
}
