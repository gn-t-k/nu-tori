import NuToriCore
import Testing

@Suite("「材料を足す」のシート")
struct IngredientAdditionDraftTests {
    static let dish = Dish.fixture()

    static func draft(
        name: String = "ゆで卵", amount: String = "1個", entersNutrients: Bool = false,
        nutrients: [Nutrient: String] = [:]
    ) -> IngredientAdditionDraft {
        var draft = IngredientAdditionDraft()
        draft.name = name
        draft.amount = amount
        draft.entersNutrients = entersNutrients
        draft.typedNutrients = nutrients
        return draft
    }

    static func entry(_ draft: IngredientAdditionDraft) -> IngredientEntry? {
        guard case .enterIngredient(let entry) = draft.edit(for: dish) else { return nil }
        return entry
    }

    @Suite("栄養を自分で入れないとき")
    struct Estimated {
        static func request(_ draft: IngredientAdditionDraft) -> IngredientEstimateRequest? {
            guard case .estimateIngredient(let request) = draft.edit(for: dish) else { return nil }
            return request
        }

        @Test("前後の空白を除いた名前と量で推定させること")
        func estimatesTyped() {
            let request = Self.request(draft(name: " ゆで卵 ", amount: " ひとつかみ\n"))

            #expect(
                request == IngredientEstimateRequest(dishId: dish.id, name: "ゆで卵", amount: "ひとつかみ"))
        }

        @Test("量が空なら、量を付けずに推定させること")
        func omitsBlankAmount() {
            #expect(
                Self.request(draft(amount: " "))
                    == IngredientEstimateRequest(dishId: dish.id, name: "ゆで卵", amount: nil))
        }

        @Test("名前が空なら保存できないこと")
        func rejectsBlankName() {
            #expect(draft(name: " ").edit(for: dish) == nil)
        }

        @Test("数字と単位に読めない量でも、書き方の注記を出さないこと")
        func acceptsAnyAmount() {
            #expect(draft(amount: "ひとつかみ").amountNote == nil)
            #expect(draft().switchNote == "オフのときは、名前と量から推定します。")
        }
    }

    @Suite("栄養を自分で入れるとき")
    struct Entered {
        @Test("空の項目を除いた数字と、数と単位に分けた量で、今の材料を残したまま足すこと")
        func entersTypedNutrients() {
            let entry = entry(
                draft(
                    amount: "１個", entersNutrients: true,
                    nutrients: [.energyKcal: "76", .proteinG: "6,2", .fatG: " "]))

            #expect(entry?.name == "ゆで卵")
            #expect(entry?.amount == IngredientAmount(quantity: 1, unit: "個"))
            #expect(entry?.nutrients == [.energyKcal: 76, .proteinG: 6.2])
            #expect(entry?.replacedIngredientIds == [])
        }

        @Test("量が空なら1食で足すこと")
        func defaultsToOneServing() {
            let entry = entry(
                draft(amount: "", entersNutrients: true, nutrients: [.energyKcal: "76"]))

            #expect(entry?.amount == IngredientAmount(quantity: 1, unit: "食"))
        }

        @Test("量を数字と単位に読めないとき、保存できず、書き方を注記で示すこと")
        func explainsUnreadableAmount() {
            let draft = draft(
                amount: "ひとつかみ", entersNutrients: true, nutrients: [.energyKcal: "76"])

            #expect(draft.edit(for: dish) == nil)
            #expect(draft.amountNote == "量は「1個」「150 g」のように、数字と単位で入れます。")
        }

        @Test("栄養が1つも無いとき、保存できないこと")
        func requiresOneNutrient() {
            #expect(draft(entersNutrients: true).edit(for: dish) == nil)
        }

        @Test("数に読めない栄養があるとき、保存できないこと")
        func rejectsUnreadableNutrient() {
            #expect(
                draft(entersNutrients: true, nutrients: [.energyKcal: "76", .fatG: "-1"])
                    .edit(for: dish) == nil)
        }

        @Test("5項目を、空の欄で出すこと")
        func listsFiveNutrients() {
            let fields = draft(entersNutrients: true).nutrientFields

            #expect(fields.map(\.name) == ["エネルギー", "たんぱく質", "脂質", "炭水化物", "食塩相当量"])
            #expect(fields.allSatisfy { $0.text.isEmpty && $0.placeholder == "—" })
        }
    }
}
