import Foundation

public struct DishNutritionDraft: Hashable, Sendable {
    private static let guide = "お店や袋に書いてある数字を入れます。直したところだけ変わります。"

    public let contents: DishContents
    public let typed: [Nutrient: String]

    public init(contents: DishContents, typed: [Nutrient: String]) {
        self.contents = contents
        self.typed = typed
    }

    public var fields: [NutrientField] {
        NutrientField.entered.map { nutrient in
            NutrientField(
                nutrient: nutrient, text: typed[nutrient] ?? shownText(of: nutrient),
                placeholder: placeholder(of: nutrient))
        }
    }

    public var notes: [String] {
        var notes = [Self.guide]
        if contents.ingredients.count > 1 {
            notes.append("保存すると、材料は「\(contents.dish.name)」1つにまとまります。")
        }
        if DishNutrientBreakdown(contents).hasLowerBound {
            notes.append("「以上」の栄養は「不明」になります。")
        }
        return notes
    }

    public var canSave: Bool {
        switch outcome {
        case .unchanged, .entry: true
        case .unacceptable: false
        }
    }

    public var entry: IngredientEntry? {
        if case .entry(let entry) = outcome { entry } else { nil }
    }

    private enum Outcome {
        case unchanged
        case entry(IngredientEntry)
        case unacceptable
    }

    private var outcome: Outcome {
        let readings = fields.map { (nutrient: $0.nutrient, reading: $0.reading) }
        guard !readings.contains(where: { $0.reading == .unreadable }) else {
            return .unacceptable
        }
        let changed = readings.filter { $0.reading != shownReading(of: $0.nutrient) }
        guard !changed.isEmpty else { return .unchanged }
        var nutrients = Dictionary(
            uniqueKeysWithValues: Nutrient.allCases.compactMap { nutrient in
                exactTotal(of: nutrient).map { (nutrient, $0) }
            })
        for (nutrient, reading) in changed {
            nutrients[nutrient] = if case .value(let value) = reading { value } else { nil }
        }
        guard !nutrients.isEmpty else { return .unacceptable }
        return .entry(
            IngredientEntry(
                dish: contents.dish,
                name: AcceptedRange.ingredientNameTrimmedLength.bounds.fieldText(
                    typed: contents.dish.name), amount: amount,
                nutrients: nutrients, replacedIngredientIds: contents.ingredients.map(\.id)))
    }

    private var amount: IngredientAmount {
        guard let quantity = contents.dish.quantity,
            AcceptedRange.ingredientQuantity.bounds.contains(quantity.value),
            let unit = AcceptedRange.ingredientUnitTrimmedLength.bounds.acceptedText(
                typed: quantity.unit)
        else { return .oneServing }
        return IngredientAmount(quantity: quantity.value, unit: unit)
    }

    private func exactTotal(of nutrient: Nutrient) -> Double? {
        if case .exactly(let value) = contents.totals[nutrient] { value } else { nil }
    }

    private func shownText(of nutrient: Nutrient) -> String {
        exactTotal(of: nutrient).map {
            DishNutrientBreakdown.Row.number($0, unit: nutrient.unit)
        } ?? ""
    }

    private func shownReading(of nutrient: Nutrient) -> NutrientField.Reading {
        NutrientField(nutrient: nutrient, text: shownText(of: nutrient), placeholder: "").reading
    }

    private func placeholder(of nutrient: Nutrient) -> String {
        let amount = contents.totals[nutrient]
        guard amount.isLowerBound, let value = amount.value else { return "不明" }
        return "\(DishNutrientBreakdown.Row.number(value, unit: nutrient.unit)) 以上"
    }
}
