public struct NutrientField: Hashable, Sendable {
    public static let entered: [Nutrient] = [
        .energyKcal, .proteinG, .fatG, .carbohydrateG, .saltEquivalentG,
    ]

    public let nutrient: Nutrient
    public let text: String
    public let placeholder: String

    public var name: String { nutrient.breakdownName }

    public var unit: String { nutrient.unit }

    enum Reading: Hashable {
        case unknown
        case value(Double)
        case unreadable
    }

    var reading: Reading {
        if DecimalText.normalized(text).isEmpty { return .unknown }
        guard let value = DecimalText.value(typed: text),
            AcceptedRange.enteredNutrientAmount.bounds.contains(value), value.isFinite
        else { return .unreadable }
        return .value(value)
    }
}
