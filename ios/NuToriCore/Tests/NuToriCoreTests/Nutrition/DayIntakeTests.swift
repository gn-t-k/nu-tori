import Foundation
import NuToriCore
import Testing

@Suite("1日の目安に対する食べた量")
struct DayIntakeTests {
    static let guide = DailyGuide(
        id: UUID(), goalId: UUID(), expenditureEstimateId: UUID(),
        effectiveDay: CalendarDay(year: 2026, month: 10, day: 6), energyKilocalories: 1850,
        proteinGrams: 130, fatGrams: 50, carbohydrateGrams: 220, limitHits: [])

    static func card(kilocalories: Double) throws -> MealCard {
        try .fixture(
            status: .estimated,
            nutrients: [
                .energyKcal: kilocalories, .proteinG: 36.0 / 4, .fatG: 72.0 / 9,
                .carbohydrateG: 36.0 / 4,
            ])
    }

    static func food(kilocalories: Double) throws -> DayFood {
        DayFood(meals: [try card(kilocalories: kilocalories)])
    }

    static func dishes(kilocalories: Double) throws -> [DishContents] {
        try card(kilocalories: kilocalories).contents.dishes
    }

    @Suite("食べた量が目安の内の日")
    struct WithinGuide {
        let food: DayFood

        init() throws {
            food = try DayIntakeTests.food(kilocalories: 925)
        }

        @Test("残りを出し、目安を右端にして食べた分だけ棒を P・F・C の比で塗ること")
        func showsRemainder() throws {
            let intake = DayIntake(food: food, dailyGuide: DayIntakeTests.guide)

            #expect(intake.remainder.text == "あと 925 kcal")
            #expect(intake.addition == nil)
            #expect(intake.bar?.eaten?.lengths == [0.125, 0.25, 0.125])
            #expect(try #require(intake.bar).guideFraction == nil)
        }

        @Test("P・F・C ごとに、目安までの残りと、目安に対する食べた割合を出すこと")
        func showsMacrosAgainstGuide() throws {
            let macros = try #require(
                DayIntake(food: food, dailyGuide: DayIntakeTests.guide).macros)

            #expect(macros.protein.remainder.text == "あと 121 g")
            #expect(macros.fat.remainder.text == "あと 42 g")
            #expect(
                macros.carbohydrate.remainder.text == "あと 211 g")
            #expect(macros.fat.eatenFraction == 0.16)
            #expect(macros.fat.addedFraction == 0)
            #expect(macros.fat.guideFraction == nil)
            #expect(macros.fat.remainderAfterAdding == nil)
            #expect(macros.unknownKilocalories == 0)
        }

        @Test("足しても目安の内なら、足したあとの残りと、P・F・C ごとの増える割合を出すこと")
        func addsWithinGuide() throws {
            let intake = DayIntake(
                food: food, dailyGuide: DayIntakeTests.guide,
                adding: try DayIntakeTests.dishes(kilocalories: 462.5))

            #expect(intake.remainder.text == "あと 925 kcal")
            #expect(intake.addition?.kilocalories == .exactly(462.5))
            #expect(
                intake.addition?.remainder.text == "あと 462 kcal")
            #expect(intake.bar?.eaten?.lengths == [0.125, 0.25, 0.125])
            let fat = try #require(intake.macros).fat
            #expect(fat.remainder.text == "あと 42 g")
            #expect(fat.remainderAfterAdding?.text == "あと 34 g")
            #expect(fat.eatenFraction == 0.16)
            #expect(fat.addedFraction == 0.16)
            #expect(fat.guideFraction == nil)
        }

        @Test("足すと目安を超えるなら、kcal の超過を出すこと")
        func addsBeyondGuide() throws {
            let intake = DayIntake(
                food: food, dailyGuide: DayIntakeTests.guide,
                adding: try DayIntakeTests.dishes(kilocalories: 2775))

            #expect(intake.remainder.text == "あと 925 kcal")
            #expect(
                intake.addition?.remainder.text == "超過 1,850 kcal")
        }

        @Test("足すと脂質だけが目安を超えるなら、kcal は超えていないので脂質は食べた量だけにし、棒は縮めて目安の位置を示すこと")
        func addsBeyondFatGuide() throws {
            let macros = try #require(
                DayIntake(
                    food: food, dailyGuide: DayIntakeTests.guide,
                    adding: try MealCard.fixture(
                        status: .estimated,
                        nutrients: [
                            .energyKcal: 800, .proteinG: 0, .fatG: 92, .carbohydrateG: 0,
                        ]
                    ).contents.dishes
                ).macros)

            #expect(
                macros.fat.remainderAfterAdding?.text == "100 g")
            #expect(macros.fat.eatenFraction == 0.08)
            #expect(macros.fat.addedFraction == 0.92)
            #expect(macros.fat.guideFraction == 0.5)
            #expect(
                macros.protein.remainderAfterAdding?.text
                    == "あと 121 g")
            #expect(macros.protein.guideFraction == nil)
        }

        @Test("足すと kcal が超えるなら、足す前は量だけだった脂質を、足したあとは超過にすること")
        func addsFatExcessWithKilocalories() throws {
            let intake = DayIntake(
                food: DayFood(meals: [
                    try .fixture(
                        status: .estimated,
                        nutrients: [
                            .energyKcal: 1665, .proteinG: 103, .fatG: 60, .carbohydrateG: 216,
                        ])
                ]), dailyGuide: DayIntakeTests.guide,
                adding: try DayIntakeTests.dishes(kilocalories: 500))

            #expect(intake.remainder.text == "目安どおり 1,665 kcal")
            #expect(intake.addition?.remainder.text == "超過 315 kcal")
            #expect(intake.macros?.fat.remainder.text == "60 g")
            #expect(intake.macros?.fat.remainderAfterAdding?.text == "超過 18 g")
        }
    }

    @Suite("食べた量が目安を超えた日")
    struct BeyondGuide {
        @Test("超過を出し、食べた量を右端にして目安の位置を示すこと")
        func showsExcess() throws {
            let intake = DayIntake(
                food: try DayIntakeTests.food(kilocalories: 3700),
                dailyGuide: DayIntakeTests.guide)

            #expect(intake.remainder.text == "超過 1,850 kcal")
            #expect(intake.bar?.eaten?.lengths == [0.25, 0.5, 0.25])
            #expect(intake.bar?.guideFraction == 0.5)
        }

        @Test("幅の中なら「目安どおり」と食べた量にし、棒に目安の位置を示さないこと")
        func showsEatenWithinBand() throws {
            let intake = DayIntake(
                food: try DayIntakeTests.food(kilocalories: 2035.4),
                dailyGuide: DayIntakeTests.guide)

            #expect(intake.remainder.text == "目安どおり 2,035 kcal")
            #expect(try #require(intake.bar).guideFraction == nil)
        }
    }

    @Suite("1日の目安が無い日")
    struct WithoutGuide {
        @Test("食べた量を出し、棒ではなく P・F・C の量を出すこと")
        func showsEaten() throws {
            let intake = DayIntake(
                food: try DayIntakeTests.food(kilocalories: 1006), dailyGuide: nil)

            #expect(intake.remainder.text == "食べた 1,006 kcal")
            #expect(intake.bar == nil)
            #expect(intake.eatenMacros == [.exactly(9), .exactly(8), .exactly(9)])
            #expect(intake.macrosAfterAdding == nil)
        }

        @Test("足すと、足したあとの食べた量と P・F・C の量を、足す前の量とともに出すこと")
        func addsToEaten() throws {
            let intake = DayIntake(
                food: try DayIntakeTests.food(kilocalories: 500), dailyGuide: nil,
                adding: try DayIntakeTests.dishes(kilocalories: 500))

            #expect(
                intake.addition?.remainder.text == "食べた 1,000 kcal")
            #expect(intake.eatenMacros == [.exactly(9), .exactly(8), .exactly(9)])
            #expect(intake.macrosAfterAdding == [.exactly(18), .exactly(16), .exactly(18)])
        }

        @Test("食事も無ければ、食べた量も P・F・C の量も 0 にすること")
        func showsZeroWithoutMeals() {
            let intake = DayIntake(food: .noMeals, dailyGuide: nil)

            #expect(intake.remainder.text == "食べた 0 kcal")
            #expect(intake.eatenMacros == [.exactly(0), .exactly(0), .exactly(0)])
        }
    }

    @Suite("食事の無い日")
    struct NoMeals {
        @Test("目安をまるごと残りにして、棒を塗らないこと")
        func leavesWholeGuide() throws {
            let intake = DayIntake(food: .noMeals, dailyGuide: DayIntakeTests.guide)

            #expect(intake.remainder.text == "あと 1,850 kcal")
            #expect(try #require(intake.bar).eaten == nil)
            #expect(try #require(intake.bar).guideFraction == nil)
        }
    }

    @Suite("推定を待っている食事だけの日")
    struct AllPending {
        @Test("残りを「—」にすること")
        func hasNoRemainder() throws {
            let intake = DayIntake(food: .allPending, dailyGuide: DayIntakeTests.guide)

            #expect(intake.remainder.text == "— kcal")
            #expect(try #require(intake.bar).eaten == nil)
        }

        @Test("足すと、食べた量は少なくても足した量なので、残りに「以下」を付けること")
        func boundsRemainderByAddition() throws {
            let intake = DayIntake(
                food: .allPending, dailyGuide: DayIntakeTests.guide,
                adding: try DayIntakeTests.dishes(kilocalories: 925))

            #expect(intake.addition?.kilocalories == .exactly(925))
            #expect(
                intake.addition?.remainder.text == "あと 925 kcal 以下")
            #expect(try #require(intake.bar).eaten == nil)
            let fat = try #require(intake.macros).fat
            #expect(fat.remainder.text == "— g")
            #expect(fat.remainderAfterAdding?.text == "あと 42 g 以下")
            #expect(fat.eatenFraction == 0)
            #expect(fat.addedFraction == 0.16)
        }
    }

    @Suite("kcal はあるが P・F・C がすべて 0 の日")
    struct WithoutMacros {
        @Test("残りから引き、棒は塗らないこと")
        func subtractsWithoutPainting() throws {
            let food = DayFood(meals: [
                try .fixture(
                    status: .estimated,
                    nutrients: [.energyKcal: 5, .proteinG: 0, .fatG: 0, .carbohydrateG: 0])
            ])
            let intake = DayIntake(food: food, dailyGuide: DayIntakeTests.guide)

            #expect(intake.remainder.text == "あと 1,845 kcal")
            #expect(try #require(intake.bar).eaten == nil)
        }
    }

    @Suite("P・F・C の分からない kcal があるとき")
    struct WithUnattributedKilocalories {
        static func card(_ nutrients: [Nutrient: Double]) throws -> MealCard {
            try .fixture(status: .estimated, nutrients: nutrients)
        }

        @Test("kcal だけの日は、食べた分をすべて不明の長さにして、残りと合わせること")
        func showsKilocaloriesOnlyAsUnknown() throws {
            let intake = DayIntake(
                food: DayFood(meals: [try Self.card([.energyKcal: 650])]),
                dailyGuide: DayIntakeTests.guide)
            let bar = try #require(intake.bar)

            #expect(intake.remainder.text == "あと 1,200 kcal")
            #expect(bar.eaten?.lengths == [0, 0, 0])
            #expect(bar.eaten?.unknown == 650.0 / 1850)
            let macros = try #require(intake.macros)
            #expect(macros.unknownKilocalories == 650)
            #expect(macros.protein.remainder.text == "— g")
        }

        @Test("P・F・C の分かる食事と混ざる日は、分かる食事の kcal だけを P・F・C の比で分けること")
        func keepsKnownMealLengths() throws {
            let intake = DayIntake(
                food: DayFood(meals: [
                    try DayIntakeTests.card(kilocalories: 925),
                    try Self.card([.energyKcal: 462.5]),
                ]),
                dailyGuide: DayIntakeTests.guide)

            #expect(intake.bar?.eaten?.lengths == [0.125, 0.25, 0.125])
            #expect(intake.bar?.eaten?.unknown == 0.25)
            #expect(
                intake.macros?.protein.remainder.text
                    == "あと 121 g 以下")
        }

        @Test("P だけ分かる料理は、P の分だけを P にして、残りを不明にすること")
        func paintsOnlyKnownMacro() throws {
            let intake = DayIntake(
                food: DayFood(meals: [try Self.card([.energyKcal: 925, .proteinG: 46.25])]),
                dailyGuide: DayIntakeTests.guide)

            #expect(intake.bar?.eaten?.lengths == [0.1, 0, 0])
            #expect(intake.bar?.eaten?.unknown == 0.4)
        }

        @Test("分かる P だけで料理の kcal を超えるときは、不明を作らず、料理の kcal の長さに収めること")
        func hasNoUnknownWhenKnownMacroExceedsKilocalories() throws {
            let intake = DayIntake(
                food: DayFood(meals: [try Self.card([.energyKcal: 370, .proteinG: 100])]),
                dailyGuide: DayIntakeTests.guide)
            let bar = try #require(intake.bar)

            #expect(bar.eaten?.lengths == [0.2, 0, 0])
            #expect(bar.eaten?.unknown == 0)
            #expect(intake.macros?.unknownKilocalories == 0)
        }

        @Test("P・F・C がすべて分かるなら、P・F・C から出した kcal と合わなくても不明を作らないこと")
        func hasNoUnknownWhenAllMacrosAreKnown() throws {
            let intake = DayIntake(
                food: try DayIntakeTests.food(kilocalories: 925),
                dailyGuide: DayIntakeTests.guide,
                adding: try DayIntakeTests.dishes(kilocalories: 462.5))

            #expect(intake.bar?.eaten?.unknown == 0)
            #expect(intake.macros?.unknownKilocalories == 0)
        }

        @Test("kcal だけの料理を載せると、その kcal を不明に数えること")
        func addsUnknown() throws {
            let intake = DayIntake(
                food: try DayIntakeTests.food(kilocalories: 925),
                dailyGuide: DayIntakeTests.guide,
                adding: try Self.card([.energyKcal: 462.5]).contents.dishes)

            #expect(intake.macros?.unknownKilocalories == 462.5)
        }

        @Test("目安を超えるなら、不明も縮めて、合わせた長さを棒の幅に収めること")
        func fitsBarBeyondGuide() throws {
            let intake = DayIntake(
                food: DayFood(meals: [
                    try DayIntakeTests.card(kilocalories: 1850),
                    try Self.card([.energyKcal: 1850]),
                ]),
                dailyGuide: DayIntakeTests.guide)

            #expect(intake.bar?.eaten?.lengths == [0.125, 0.25, 0.125])
            #expect(intake.bar?.eaten?.unknown == 0.5)
            #expect(intake.bar?.guideFraction == 0.5)
        }
    }
}

extension DayIntake.WidthFractions {
    fileprivate var lengths: [Double] { [protein, fat, carbohydrate] }
}

extension DayIntake {
    fileprivate var bar: Bar? {
        switch breakdown {
        case .againstGuide(let bar, _): bar
        case .amounts: nil
        }
    }

    fileprivate var macros: Macros? {
        switch breakdown {
        case .againstGuide(_, let macros): macros
        case .amounts: nil
        }
    }

    fileprivate var eatenMacros: [NutrientAmount]? {
        switch breakdown {
        case .againstGuide: nil
        case .amounts(let eaten, _): eaten.macros
        }
    }

    fileprivate var macrosAfterAdding: [NutrientAmount]? {
        switch breakdown {
        case .againstGuide: nil
        case .amounts(_, let afterAdding): afterAdding?.macros
        }
    }
}

extension NutrientTotals {
    fileprivate var macros: [NutrientAmount] {
        [self[.proteinG], self[.fatG], self[.carbohydrateG]]
    }
}
