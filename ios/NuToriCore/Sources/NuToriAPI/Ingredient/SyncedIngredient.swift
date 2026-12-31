public import Foundation

public struct SyncedIngredient: Sendable, Equatable {
    public let id: UUID
    public let dishId: UUID
    public let name: String
    public let quantity: Double
    public let quantitySource: SyncedQuantitySource
    public let unit: String
    public let edibleGramsPerUnit: Double
    public let positionInDish: Int
    public let nutrientSource: NutrientSource
    public let nutrients: [String: Double]
    public let addedByUser: Bool

    public init(
        id: UUID,
        dishId: UUID,
        name: String,
        quantity: Double,
        quantitySource: SyncedQuantitySource,
        unit: String,
        edibleGramsPerUnit: Double,
        positionInDish: Int,
        nutrientSource: NutrientSource,
        nutrients: [String: Double],
        addedByUser: Bool = false
    ) {
        self.id = id
        self.dishId = dishId
        self.name = name
        self.quantity = quantity
        self.quantitySource = quantitySource
        self.unit = unit
        self.edibleGramsPerUnit = edibleGramsPerUnit
        self.positionInDish = positionInDish
        self.nutrientSource = nutrientSource
        self.nutrients = nutrients
        self.addedByUser = addedByUser
    }

    public enum NutrientSource: Sendable, Equatable {
        case nutritionLabel(basisGrams: Double)
        case entered(basisGrams: Double)
        // 成分表の食品番号（5 桁の文字列）
        case foodComposition(foodNumber: String)
        case estimated
        case shopPublished(basisGrams: Double, publication: ShopPublication)
    }

    public struct ShopPublication: Sendable, Equatable {
        public let shop: String
        public let tableURL: URL
        public let checkedAt: Date

        public init(shop: String, tableURL: URL, checkedAt: Date) {
            self.shop = shop
            self.tableURL = tableURL
            self.checkedAt = checkedAt
        }
    }
}
