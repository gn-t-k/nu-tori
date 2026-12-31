public import Foundation

public struct Ingredient: Hashable, Sendable {
    public let id: UUID
    public let dishId: UUID
    public let name: String
    public let quantity: Double
    public let quantitySource: QuantitySource
    public let unit: String
    public let edibleGramsPerUnit: Double
    public let positionInDish: Int
    public let nutrientSource: NutrientSource
    public let nutrients: [Nutrient: Double]
    public let addedByUser: Bool

    public init(
        id: UUID,
        dishId: UUID,
        name: String,
        quantity: Double,
        quantitySource: QuantitySource,
        unit: String,
        edibleGramsPerUnit: Double,
        positionInDish: Int,
        nutrientSource: NutrientSource,
        nutrients: [Nutrient: Double],
        addedByUser: Bool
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

    public func amount(of nutrient: Nutrient) -> Double? {
        nutrients[nutrient].map { $0 * quantity * edibleGramsPerUnit / nutrientSource.basisGrams }
    }

    var grams: Double { quantity * edibleGramsPerUnit }

    func quantity(ofGrams grams: Double) -> Double {
        abs(grams - self.grams) < 0.01 ? quantity : grams / edibleGramsPerUnit
    }
}

extension Sequence<Ingredient> {
    func sortedInDishOrder() -> [Ingredient] {
        sorted { ($0.positionInDish, $0.id.uuidString) < ($1.positionInDish, $1.id.uuidString) }
    }

    func nextPosition(inDish dishId: UUID) -> Int {
        filter { $0.dishId == dishId }.map(\.positionInDish).max().map { $0 + 1 } ?? 0
    }
}

public enum NutrientSource: Hashable, Sendable {
    case nutritionLabel(basisGrams: Double)
    case entered(basisGrams: Double)
    // 成分表の食品番号（5 桁の文字列）
    case foodComposition(foodNumber: String)
    case estimated
    case shopPublished(basisGrams: Double, publication: ShopPublication)

    // 成分表と推定の値は可食部 100 g あたり
    public var basisGrams: Double {
        switch self {
        case .nutritionLabel(let basisGrams), .entered(let basisGrams),
            .shopPublished(let basisGrams, _):
            basisGrams
        case .foodComposition, .estimated: 100
        }
    }

    public var kind: Kind {
        switch self {
        case .nutritionLabel, .shopPublished: .published
        case .entered: .entered
        case .foodComposition: .foodComposition
        case .estimated: .estimated
        }
    }

    public enum Kind: Hashable, Sendable, CaseIterable {
        case published
        case entered
        case foodComposition
        case estimated
    }
}
