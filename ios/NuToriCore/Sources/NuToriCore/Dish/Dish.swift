public import Foundation

public struct Dish: Hashable, Sendable {
    public let id: UUID
    public let mealId: UUID
    public let name: String
    public let quantity: Quantity?
    public let positionInMeal: Int
    public let version: Int

    public init(
        id: UUID,
        mealId: UUID,
        name: String,
        quantity: Quantity?,
        positionInMeal: Int,
        version: Int
    ) {
        self.id = id
        self.mealId = mealId
        self.name = name
        self.quantity = quantity
        self.positionInMeal = positionInMeal
        self.version = version
    }

    public struct Quantity: Hashable, Sendable {
        public let value: Double
        public let unit: String
        public let source: QuantitySource

        public init(value: Double, unit: String, source: QuantitySource) {
            self.value = value
            self.unit = unit
            self.source = source
        }
    }

    static func acceptedName(typed: String) -> String? {
        AcceptedRange.dishNameTrimmedLength.bounds.acceptedText(typed: typed)
    }

    public static func nameFieldText(typed: String) -> String {
        AcceptedRange.dishNameTrimmedLength.bounds.fieldText(typed: typed)
    }
}
