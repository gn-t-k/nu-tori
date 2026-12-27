import Foundation

public struct IngredientAdditionDraft: Hashable, Sendable {
    public var name = ""
    public var amount = ""
    public var entersNutrients = false
    public var typedNutrients: [Nutrient: String] = [:]

    public init() {}

    public static func nameFieldText(typed: String) -> String {
        AcceptedRange.ingredientNameTrimmedLength.bounds.fieldText(typed: typed)
    }

    public static func amountFieldText(typed: String) -> String {
        AcceptedRange.ingredientAmountTrimmedLength.bounds.fieldText(typed: typed)
    }

    public var amountPlaceholder: String { entersNutrients ? "空なら1食" : "空なら推定します" }

    public var amountNote: String? {
        entersNutrients && enteredAmount == nil
            ? "量は「1個」「150 g」のように、数字と単位で入れます。" : nil
    }

    public var switchNote: String {
        entersNutrients
            ? "足す量に入っている分の数字を入れます。空のところは「不明」になります。"
            : "オフのときは、名前と量から推定します。"
    }

    public var nutrientFields: [NutrientField] {
        NutrientField.entered.map {
            NutrientField(nutrient: $0, text: typedNutrients[$0] ?? "", placeholder: "—")
        }
    }

    public func edit(for dish: Dish) -> UserEdit? {
        guard let name = AcceptedRange.ingredientNameTrimmedLength.bounds.acceptedText(typed: name)
        else { return nil }
        if entersNutrients {
            guard let amount = enteredAmount, let nutrients = enteredNutrients else { return nil }
            return .enterIngredient(
                IngredientEntry(
                    dish: dish, name: name, amount: amount, nutrients: nutrients,
                    replacedIngredientIds: []))
        }
        return .estimateIngredient(
            IngredientEstimateRequest(
                dishId: dish.id, name: name,
                amount: AcceptedRange.ingredientAmountTrimmedLength.bounds.acceptedText(
                    typed: amount)))
    }

    private var enteredAmount: IngredientAmount? {
        amount.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? .oneServing : IngredientAmount(typed: amount)
    }

    private var enteredNutrients: [Nutrient: Double]? {
        var nutrients: [Nutrient: Double] = [:]
        for field in nutrientFields {
            switch field.reading {
            case .unknown: continue
            case .value(let value): nutrients[field.nutrient] = value
            case .unreadable: return nil
            }
        }
        return nutrients.isEmpty ? nil : nutrients
    }
}
