import Foundation

public struct IngredientAmount: Hashable, Sendable {
    public static let oneServing = IngredientAmount(quantity: 1, unit: "食")

    public let quantity: Double
    public let unit: String

    public init(quantity: Double, unit: String) {
        self.quantity = quantity
        self.unit = unit
    }

    public init?(typed: String) {
        let text = DecimalText.normalized(typed)
        let number = text.prefix { $0.isASCII && $0.isNumber || $0 == "." || $0 == "," }
        let rest = text.dropFirst(number.count).trimmingCharacters(in: .whitespaces)
        guard let quantity = DecimalText.value(typed: String(number)),
            AcceptedRange.ingredientQuantity.bounds.contains(quantity),
            let unit = AcceptedRange.ingredientUnitTrimmedLength.bounds.acceptedText(typed: rest),
            unit.first?.isLetter == true,
            !unit.contains(where: { $0.isNumber || $0 == "半" })
        else { return nil }
        self.init(quantity: quantity, unit: unit)
    }
}
