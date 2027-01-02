import Foundation
import NuToriCore
import Testing

@Suite("栄養の内訳")
struct NutrientBreakdownTests {
    static func breakdown(_ ingredients: [Ingredient]) -> NutrientBreakdown {
        let dish = Dish.fixture()
        return NutrientBreakdown(
            DishContents(
                dish: dish,
                ingredients: ingredients.map {
                    .fixture(
                        dishId: dish.id, nutrientSource: $0.nutrientSource, nutrients: $0.nutrients)
                }, progress: .settled, failedAdditionName: nil
            ).totals)
    }

    static func text(_ breakdown: NutrientBreakdown, _ name: String) throws -> String {
        try #require(breakdown.groups.flatMap(\.rows).first { $0.name == name }).text
    }

    @Test("主な栄養・ミネラル・ビタミンの順に、16項目を並べること")
    func items() {
        let breakdown = Self.breakdown([.fixture()])

        #expect(breakdown.groups.map(\.title) == ["主な栄養", "ミネラル", "ビタミン"])
        #expect(
            breakdown.groups.map { $0.rows.map(\.name) } == [
                ["エネルギー", "たんぱく質", "脂質", "炭水化物", "食物繊維", "食塩相当量"],
                ["カルシウム", "鉄", "亜鉛", "カリウム", "マグネシウム"],
                ["ビタミンA", "ビタミンB1", "ビタミンB2", "ビタミンC", "ビタミンD"],
            ])
    }

    @Suite("材料がすべての値を持つとき")
    struct AllKnown {
        let breakdown: NutrientBreakdown

        init() {
            breakdown = NutrientBreakdownTests.breakdown([
                .fixture(nutrients: [.energyKcal: 150, .proteinG: 2.5, .calciumMg: 3]),
                .fixture(nutrients: [.energyKcal: 239, .proteinG: 3.5, .calciumMg: 9]),
            ])
        }

        @Test("料理の今の材料の値を足すこと")
        func sumsIngredients() throws {
            #expect(try NutrientBreakdownTests.text(breakdown, "エネルギー") == "389 kcal")
            #expect(try NutrientBreakdownTests.text(breakdown, "たんぱく質") == "6.0 g")
            #expect(try NutrientBreakdownTests.text(breakdown, "カルシウム") == "12 mg")
        }
    }

    @Suite("一部の材料だけ分からない栄養と、どの材料でも分からない栄養があるとき")
    struct PartlyUnknown {
        let breakdown: NutrientBreakdown

        init() {
            breakdown = NutrientBreakdownTests.breakdown([
                .fixture(nutrients: [.energyKcal: 150, .ironMg: 0.4]),
                .fixture(nutrients: [.energyKcal: 50]),
            ])
        }

        @Test("一部の材料だけ分からない栄養は、分かる分に「以上」を付けること")
        func atLeast() throws {
            let iron = try #require(breakdown.groups.flatMap(\.rows).first { $0.name == "鉄" })

            #expect(try NutrientBreakdownTests.text(breakdown, "エネルギー") == "200 kcal")
            #expect(iron.text == "0.4 mg 以上")
            #expect(!iron.isUnknown)
        }

        @Test("どの材料でも分からない栄養は「不明」にすること")
        func unknown() throws {
            let vitaminC = try #require(
                breakdown.groups.flatMap(\.rows).first { $0.name == "ビタミンC" })

            #expect(vitaminC.text == "不明")
            #expect(vitaminC.isUnknown)
        }

        @Test("「以上」と「不明」の両方の意味を書くこと")
        func note() {
            #expect(
                breakdown.note
                    == "「以上」は、一部の材料の値が分からず、分かる分だけを足した値です。「不明」は、どの材料も値が分からない栄養です。")
        }
    }

    @Suite("推定した材料だけの料理のとき")
    struct EstimatedOnly {
        let breakdown: NutrientBreakdown

        init() {
            breakdown = NutrientBreakdownTests.breakdown([
                .fixture(nutrientSource: .estimated, nutrients: [.energyKcal: 300, .proteinG: 10])
            ])
        }

        @Test("ミネラルとビタミンの行を「不明」で並べること")
        func showsUnknownMineralsAndVitamins() {
            #expect(breakdown.groups[1].rows.allSatisfy { $0.text == "不明" })
            #expect(breakdown.groups[2].rows.allSatisfy { $0.text == "不明" })
        }

        @Test("「不明」の意味だけを書くこと")
        func note() {
            #expect(breakdown.note == "「不明」は、どの材料も値が分からない栄養です。")
        }
    }

    static let everyItem: [Nutrient: Double] = Dictionary(
        uniqueKeysWithValues: [
            Nutrient.energyKcal, .proteinG, .fatG, .carbohydrateG, .fiberG, .saltEquivalentG,
            .calciumMg, .ironMg, .zincMg, .potassiumMg, .magnesiumMg,
            .vitaminAUg, .vitaminB1Mg, .vitaminB2Mg, .vitaminCMg, .vitaminDUg,
        ].map { ($0, 1.0) })

    @Suite("内訳の16項目をすべての材料が持つとき")
    struct EveryItemKnown {
        let breakdown: NutrientBreakdown

        init() {
            breakdown = NutrientBreakdownTests.breakdown([
                .fixture(nutrients: NutrientBreakdownTests.everyItem),
                .fixture(nutrients: NutrientBreakdownTests.everyItem),
            ])
        }

        @Test("「以上」と「不明」の意味を書かないこと")
        func noNote() {
            #expect(breakdown.note == nil)
        }
    }

    @Suite("一部の材料だけ分からない栄養があり、どの材料でも分からない栄養が無いとき")
    struct PartlyUnknownOnly {
        let breakdown: NutrientBreakdown

        init() {
            var withoutIron = NutrientBreakdownTests.everyItem
            withoutIron[.ironMg] = nil
            breakdown = NutrientBreakdownTests.breakdown([
                .fixture(nutrients: NutrientBreakdownTests.everyItem),
                .fixture(nutrients: withoutIron),
            ])
        }

        @Test("「以上」の意味だけを書くこと")
        func note() {
            #expect(breakdown.note == "「以上」は、一部の材料の値が分からず、分かる分だけを足した値です。")
        }
    }

    @Suite("値の桁がさまざまなとき")
    struct Digits {
        let breakdown: NutrientBreakdown

        init() {
            breakdown = NutrientBreakdownTests.breakdown([
                .fixture(nutrients: [
                    .carbohydrateG: 77, .potassiumMg: 120, .vitaminDUg: 1.5, .vitaminB1Mg: 0.06,
                    .vitaminCMg: 0, .vitaminAUg: 45,
                ])
            ])
        }

        @Test("g は小数1桁、mg と µg は 10 以上を整数・1 以上を小数1桁・1 未満を小数2桁まで（末尾の 0 を除く）にし、0 は 0 と書くこと")
        func digits() throws {
            #expect(try NutrientBreakdownTests.text(breakdown, "炭水化物") == "77.0 g")
            #expect(try NutrientBreakdownTests.text(breakdown, "カリウム") == "120 mg")
            #expect(try NutrientBreakdownTests.text(breakdown, "ビタミンD") == "1.5 µg")
            #expect(try NutrientBreakdownTests.text(breakdown, "ビタミンB1") == "0.06 mg")
            #expect(try NutrientBreakdownTests.text(breakdown, "ビタミンC") == "0 mg")
            #expect(try NutrientBreakdownTests.text(breakdown, "ビタミンA") == "45 µg")
        }
    }
}
