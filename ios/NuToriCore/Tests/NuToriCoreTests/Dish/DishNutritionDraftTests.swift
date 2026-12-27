import Foundation
import NuToriCore
import Testing

@Suite("「栄養」のシート")
struct DishNutritionDraftTests {
    static let nutrients: [Nutrient: Double] = [
        .energyKcal: 300.4, .proteinG: 12.34, .fatG: 8, .carbohydrateG: 40, .saltEquivalentG: 1.5,
        .calciumMg: 20,
    ]

    static func contents(
        name: String = "ラーメン",
        quantity: Dish.Quantity? = Dish.Quantity(value: 2, unit: "杯", source: .estimated),
        nutrients: [[Nutrient: Double]] = [DishNutritionDraftTests.nutrients]
    ) -> DishContents {
        let dish = Dish.fixture(name: name, quantity: quantity)
        return DishContents(
            dish: dish,
            ingredients: nutrients.enumerated().map {
                .fixture(dishId: dish.id, positionInDish: $0.offset, nutrients: $0.element)
            },
            progress: .settled, failedAdditionName: nil)
    }

    static func field(_ draft: DishNutritionDraft, _ nutrient: Nutrient) throws -> NutrientField {
        try #require(draft.fields.first { $0.nutrient == nutrient })
    }

    @Suite("何も直していないとき")
    struct Unchanged {
        let draft = DishNutritionDraft(contents: contents(), typed: [:])

        @Test("5項目に今の合計を入れておくこと")
        func showsTotals() {
            #expect(draft.fields.map(\.text) == ["300", "12.3", "8.0", "40.0", "1.5"])
            #expect(draft.fields.map(\.unit) == ["kcal", "g", "g", "g", "g"])
        }

        @Test("保存しても何も書かないこと")
        func writesNothing() {
            #expect(draft.canSave)
            #expect(draft.entry == nil)
        }

        @Test("同じ数に打ち直しても、何も書かないこと")
        func writesNothingForSameNumber() {
            let retyped = DishNutritionDraft(
                contents: draft.contents, typed: [.energyKcal: "300.0", .fatG: "8"])

            #expect(retyped.entry == nil)
        }
    }

    @Suite("エネルギーだけを直したとき")
    struct EnergyCorrected {
        @Test("今の材料ぜんぶを、料理と同じ名前と量の材料1つに入れ替えること")
        func replacesAllIngredients() throws {
            let contents = contents(nutrients: [nutrients, nutrients])
            let entry = try #require(
                DishNutritionDraft(contents: contents, typed: [.energyKcal: "720"]).entry)

            #expect(entry.dish == contents.dish)
            #expect(entry.name == "ラーメン")
            #expect(entry.amount == IngredientAmount(quantity: 2, unit: "杯"))
            #expect(entry.replacedIngredientIds == contents.ingredients.map(\.id))
        }

        @Test("料理の名前が材料の名前の上限より長ければ、上限までにすること")
        func shortensLongName() throws {
            let contents = contents(name: String(repeating: "あ", count: 101))
            let entry = try #require(
                DishNutritionDraft(contents: contents, typed: [.energyKcal: "720"]).entry)

            #expect(entry.name == String(repeating: "あ", count: 100))
        }

        @Test("直していない項目とシートに出さない栄養は、丸める前の今の合計を使うこと")
        func keepsOtherTotals() throws {
            let entry = try #require(
                DishNutritionDraft(contents: contents(), typed: [.energyKcal: "720"]).entry)

            #expect(
                entry.nutrients == [
                    .energyKcal: 720, .proteinG: 12.34, .fatG: 8, .carbohydrateG: 40,
                    .saltEquivalentG: 1.5, .calciumMg: 20,
                ])
        }

        @Test("料理の量が無いとき、1食にすること")
        func usesOneServingWithoutQuantity() throws {
            let entry = try #require(
                DishNutritionDraft(contents: contents(quantity: nil), typed: [.energyKcal: "720"])
                    .entry)

            #expect(entry.amount == IngredientAmount(quantity: 1, unit: "食"))
        }
    }

    @Suite("「以上」と「不明」の栄養があるとき")
    struct PartlyKnown {
        let contents = DishNutritionDraftTests.contents(
            nutrients: [[.energyKcal: 300, .proteinG: 10], [.energyKcal: 254]])

        @Test("「以上」の値と「不明」を、空の欄の見本に出すこと")
        func showsAsPlaceholders() throws {
            let draft = DishNutritionDraft(contents: contents, typed: [:])

            let protein = try field(draft, .proteinG)
            let fat = try field(draft, .fatG)
            #expect(try field(draft, .energyKcal).text == "554")
            #expect([protein.text, protein.placeholder] == ["", "10.0 以上"])
            #expect([fat.text, fat.placeholder] == ["", "不明"])
        }

        @Test("直さなかった「以上」と「不明」の栄養を、不明にすること")
        func dropsLowerBounds() throws {
            let entry = try #require(
                DishNutritionDraft(contents: contents, typed: [.energyKcal: "720"]).entry)

            #expect(entry.nutrients == [.energyKcal: 720])
        }

        @Test("「以上」の栄養が「不明」になることを注記すること")
        func notesLowerBounds() {
            #expect(
                DishNutritionDraft(contents: contents, typed: [:]).notes == [
                    "お店や袋に書いてある数字を入れます。直したところだけ変わります。",
                    "保存すると、材料は「ラーメン」1つにまとまります。",
                    "「以上」の栄養は「不明」になります。",
                ])
        }
    }

    @Suite("材料が1つで、どの栄養も分かるとき")
    struct SingleKnownIngredient {
        @Test("まとまることと「以上」のことを注記しないこと")
        func showsGuideOnly() {
            let known = Dictionary(uniqueKeysWithValues: Nutrient.allCases.map { ($0, 1.0) })

            #expect(
                DishNutritionDraft(contents: contents(nutrients: [known]), typed: [:]).notes == [
                    "お店や袋に書いてある数字を入れます。直したところだけ変わります。"
                ])
        }
    }

    @Suite("欄を空にしたり、数でない文字を打ったりしたとき")
    struct BlankOrUnreadable {
        @Test("空にした項目を不明にすること")
        func clearsToUnknown() throws {
            let entry = try #require(
                DishNutritionDraft(contents: contents(), typed: [.proteinG: ""]).entry)

            #expect(entry.nutrients[.proteinG] == nil)
            #expect(entry.nutrients[.energyKcal] == 300.4)
        }

        @Test("数に読めない項目があるとき、保存できないこと")
        func rejectsUnreadable() {
            #expect(!DishNutritionDraft(contents: contents(), typed: [.fatG: "8g"]).canSave)
            #expect(!DishNutritionDraft(contents: contents(), typed: [.fatG: "-8"]).canSave)
        }

        @Test("分かる栄養が1つも残らないとき、保存できないこと")
        func rejectsAllUnknown() {
            let draft = DishNutritionDraft(
                contents: contents(nutrients: [[.energyKcal: 300]]), typed: [.energyKcal: ""])

            #expect(!draft.canSave)
        }
    }
}
