import Foundation
import NuToriCore
import Testing

@Suite("1日に食べた量と1日の目安の比べ")
struct DayAgainstGuideTests {
    static func day(
        _ eaten: [Nutrient: Double], unknownMixed: Bool = false, guide: TestCase.Amounts
    ) -> DayAgainstGuide {
        let dishId = UUID()
        let known = Ingredient.fixture(dishId: dishId, nutrients: eaten)
        let unknown = Ingredient.fixture(dishId: dishId, nutrients: [:])
        return DayAgainstGuide(
            eaten: NutrientTotals(ingredients: unknownMixed ? [known, unknown] : [known]),
            guide: DailyGuide(
                id: UUID(), goalId: UUID(), expenditureEstimateId: UUID(),
                effectiveDay: CalendarDay(year: 2026, month: 10, day: 6),
                energyKilocalories: guide.energyKcal, proteinGrams: guide.protein,
                fatGrams: guide.fat, carbohydrateGrams: guide.carbohydrate, limitHits: []))
    }

    static let guide = TestCase.Amounts(energyKcal: 1600, protein: 100, fat: 45, carbohydrate: 200)

    // swiftlint:disable:next no_parameterized_test - 入力と期待値は shared/ の JSON にあり、サーバーのテストと同じ表を回す
    @Test(
        "サーバーと同じ入力から、同じ判定を返すこと",
        arguments: try SharedTestCases.decode(
            [TestCase].self, fromFileNamed: "daily-guide-band.test-cases.json")
    )
    func matchesServer(testCase: TestCase) {
        let day = Self.day(testCase.eaten.nutrients, guide: testCase.guide)

        #expect(day.energy.standing == testCase.expected.energyKcal)
        #expect(day.protein.standing == testCase.expected.protein)
        #expect(day.fat.standing == testCase.expected.fat)
        #expect(day.carbohydrate.standing == testCase.expected.carbohydrate)
    }

    @Suite("どれも届いていない日")
    struct Below {
        let day = DayAgainstGuideTests.day(
            [.energyKcal: 1438.6, .proteinG: 50, .fatG: 20, .carbohydrateG: 180],
            guide: DayAgainstGuideTests.guide)

        @Test("「あと」と、丸めた食べた量から数えた差を書くこと")
        func remainder() {
            #expect(day.energy.remainder.text == "あと 161 kcal")
            #expect(day.protein.remainder.text == "あと 50 g")
            #expect(day.fat.remainder.text == "あと 25 g")
            #expect(day.carbohydrate.remainder.text == "あと 20 g")
        }

        @Test("目安を右端として、食べた分だけバーを満たすこと")
        func filledFraction() {
            #expect(day.protein.filledFraction == 0.5)
        }
    }

    @Suite("kcal が幅の中で、P・F・C が目安より多い日")
    struct Met {
        let day = DayAgainstGuideTests.day(
            [.energyKcal: 1665, .proteinG: 103, .fatG: 60, .carbohydrateG: 216],
            guide: DayAgainstGuideTests.guide)

        @Test("kcal は「目安どおり」、たんぱく質は「届いた」、脂質と炭水化物は語なしで、食べた量を書くこと")
        func remainder() {
            #expect(day.energy.remainder.text == "目安どおり 1,665 kcal")
            #expect(day.protein.remainder.text == "届いた 103 g")
            #expect(day.fat.remainder.text == "60 g")
            #expect(day.carbohydrate.remainder.text == "216 g")
        }

        @Test("バーを右端まで満たすこと")
        func filledFraction() {
            #expect(day.fat.filledFraction == 1)
        }
    }

    @Suite("kcal も P・F・C も目安を超えた日")
    struct Over {
        let day = DayAgainstGuideTests.day(
            [.energyKcal: 1761, .proteinG: 130, .fatG: 57, .carbohydrateG: 230],
            guide: DayAgainstGuideTests.guide)

        @Test("たんぱく質のほかは「超過」と目安からの差を書くこと")
        func remainder() {
            #expect(day.energy.remainder.text == "超過 161 kcal")
            #expect(day.protein.remainder.text == "届いた 130 g")
            #expect(day.fat.remainder.text == "超過 12 g")
            #expect(day.carbohydrate.remainder.text == "超過 30 g")
        }
    }

    @Suite("「不明」の材料が混じる日")
    struct LowerBound {
        @Test("残りは多くてその値なので「以下」を付けること")
        func below() {
            let day = DayAgainstGuideTests.day(
                [.energyKcal: 551], unknownMixed: true, guide: DayAgainstGuideTests.guide)

            #expect(day.energy.remainder.text == "あと 1,049 kcal 以下")
        }

        @Test("目安どおりの日に出す食べた量は、少なくてその値なので「以上」を付けること")
        func met() {
            let day = DayAgainstGuideTests.day(
                [.energyKcal: 1600, .proteinG: 103, .fatG: 60, .carbohydrateG: 180],
                unknownMixed: true, guide: DayAgainstGuideTests.guide)

            #expect(day.energy.remainder.text == "目安どおり 1,600 kcal 以上")
            #expect(day.protein.remainder.text == "届いた 103 g 以上")
            #expect(day.fat.remainder.text == "60 g 以上")
            #expect(day.carbohydrate.remainder.text == "あと 20 g 以下")
        }

        @Test("超過は少なくてその値なので「以上」を付けること")
        func over() {
            let day = DayAgainstGuideTests.day(
                [.energyKcal: 1800], unknownMixed: true, guide: DayAgainstGuideTests.guide)

            #expect(day.energy.remainder.text == "超過 200 kcal 以上")
        }
    }

    @Suite("食べた量が分からない日")
    struct Unknown {
        let day = DayAgainstGuideTests.day([:], guide: DayAgainstGuideTests.guide)

        @Test("判定せず、語を置かずに「—」にすること")
        func remainder() {
            #expect(day.energy.standing == nil)
            #expect(day.energy.remainder.text == "— kcal")
            #expect(day.protein.remainder.text == "— g")
        }

        @Test("バーを満たさないこと")
        func filledFraction() {
            #expect(day.protein.filledFraction == 0)
        }
    }

    @Suite("丸めると幅の端と同じになる量の日")
    struct RoundedToBandEdge {
        @Test("画面に出る数と食い違わないよう、超えたことにしないこと")
        func standing() {
            let day = DayAgainstGuideTests.day(
                [.energyKcal: 1760.4], guide: DayAgainstGuideTests.guide)

            #expect(day.energy.standing == .met)
        }
    }

    @Suite("目安が 0 の日")
    struct ZeroGuide {
        @Test("バーを満たさないこと")
        func filledFraction() {
            let day = DayAgainstGuideTests.day(
                [.energyKcal: 1600, .fatG: 10],
                guide: .init(energyKcal: 1600, protein: 100, fat: 0, carbohydrate: 200))

            #expect(day.fat.filledFraction == 0)
        }
    }

    struct TestCase: Decodable, Sendable, CustomTestStringConvertible {
        let name: String
        let eaten: Amounts
        let guide: Amounts
        let expected: Standings

        var testDescription: String { name }

        struct Amounts: Decodable, Sendable {
            let energyKcal: Int
            let protein: Int
            let fat: Int
            let carbohydrate: Int

            var nutrients: [Nutrient: Double] {
                [
                    .energyKcal: Double(energyKcal), .proteinG: Double(protein),
                    .fatG: Double(fat), .carbohydrateG: Double(carbohydrate),
                ]
            }
        }

        struct Standings: Decodable, Sendable {
            let energyKcal: GuideStanding
            let protein: GuideStanding
            let fat: GuideStanding
            let carbohydrate: GuideStanding
        }
    }
}
