import Foundation
import NuToriCore

extension Ingredient {
    static func fixture(
        id: UUID = UUID(),
        dishId: UUID = UUID(),
        name: String = "鶏もも肉",
        quantity: Double = 100,
        quantitySource: QuantitySource = .estimated,
        unit: String = "g",
        edibleGramsPerUnit: Double = 1,
        positionInDish: Int = 0,
        nutrientSource: NutrientSource = .foodComposition(foodNumber: "11225"),
        nutrients: [Nutrient: Double] = [:],
        addedByUser: Bool = false
    ) -> Ingredient {
        Ingredient(
            id: id,
            dishId: dishId,
            name: name,
            quantity: quantity,
            quantitySource: quantitySource,
            unit: unit,
            edibleGramsPerUnit: edibleGramsPerUnit,
            positionInDish: positionInDish,
            nutrientSource: nutrientSource,
            nutrients: nutrients,
            addedByUser: addedByUser
        )
    }
}

extension Dish {
    static func fixture(
        id: UUID = UUID(),
        mealId: UUID = UUID(),
        name: String = "親子丼",
        quantity: Quantity? = Quantity(value: 1, unit: "杯", source: .estimated),
        positionInMeal: Int = 0,
        version: Int = 1
    ) -> Dish {
        Dish(
            id: id, mealId: mealId, name: name, quantity: quantity,
            positionInMeal: positionInMeal, version: version)
    }
}
