import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedIngredient {
    @Attribute(.unique) var ingredientId: UUID
    var dishId: UUID
    var name: String
    var quantity: Double
    var quantitySource: String
    var unit: String
    var edibleGramsPerUnit: Double
    var positionInDish: Int
    var sourceType: String
    var labelBasisGrams: Double?
    var foodNumber: String?
    var nutrientNames: [String]
    var nutrientValues: [Double]
    // 欄を足す前の版が書いた行では nil になる
    var addedByUser: Bool?

    init(_ ingredient: Ingredient) {
        ingredientId = ingredient.id
        dishId = UUID()
        name = ""
        quantity = 0
        quantitySource = ""
        unit = ""
        edibleGramsPerUnit = 0
        positionInDish = 0
        sourceType = ""
        nutrientNames = []
        nutrientValues = []
        apply(ingredient)
    }

    func apply(_ ingredient: Ingredient) {
        dishId = ingredient.dishId
        name = ingredient.name
        quantity = ingredient.quantity
        quantitySource = ingredient.quantitySource.stored
        unit = ingredient.unit
        edibleGramsPerUnit = ingredient.edibleGramsPerUnit
        positionInDish = ingredient.positionInDish
        let stored = Self.stored(ingredient.nutrientSource)
        sourceType = stored.type
        labelBasisGrams = stored.labelBasisGrams
        foodNumber = stored.foodNumber
        let nutrients = Self.stored(ingredient.nutrients)
        nutrientNames = nutrients.names
        nutrientValues = nutrients.values
        addedByUser = ingredient.addedByUser
    }

    func ingredient() -> Ingredient? {
        guard let source = nutrientSource(),
            let storedQuantitySource = QuantitySource(stored: quantitySource)
        else { return nil }
        var nutrients: [Nutrient: Double] = [:]
        for (name, value) in zip(nutrientNames, nutrientValues) {
            if let nutrient = Nutrient(rawValue: name) {
                nutrients[nutrient] = value
            }
        }
        return Ingredient(
            id: ingredientId,
            dishId: dishId,
            name: name,
            quantity: quantity,
            quantitySource: storedQuantitySource,
            unit: unit,
            edibleGramsPerUnit: edibleGramsPerUnit,
            positionInDish: positionInDish,
            nutrientSource: source,
            nutrients: nutrients,
            addedByUser: addedByUser == true
        )
    }

    private func nutrientSource() -> NutrientSource? {
        switch sourceType {
        case "nutrition_label": labelBasisGrams.map { .nutritionLabel(basisGrams: $0) }
        case "entered": labelBasisGrams.map { .entered(basisGrams: $0) }
        case "food_composition": foodNumber.map { .foodComposition(foodNumber: $0) }
        case "estimated": .estimated
        // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
        default: nil
        }
    }

    private static func stored(_ source: NutrientSource) -> (
        type: String, labelBasisGrams: Double?, foodNumber: String?
    ) {
        switch source {
        case .nutritionLabel(let basisGrams): ("nutrition_label", basisGrams, nil)
        case .entered(let basisGrams): ("entered", basisGrams, nil)
        case .foodComposition(let foodNumber): ("food_composition", nil, foodNumber)
        case .estimated: ("estimated", nil, nil)
        }
    }

    private static func stored(_ nutrients: [Nutrient: Double]) -> (
        names: [String], values: [Double]
    ) {
        let sorted = nutrients.sorted { $0.key.rawValue < $1.key.rawValue }
        return (sorted.map { $0.key.rawValue }, sorted.map { $0.value })
    }
}
