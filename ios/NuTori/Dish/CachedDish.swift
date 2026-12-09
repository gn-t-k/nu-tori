import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedDish {
    @Attribute(.unique) var dishId: UUID
    var mealId: UUID
    var name: String
    /// SwiftData の @Model は列に enum の associated value や構造体の optional を素直に持てないので、3つの optional に分け、読む口（`dish()`）で組にする
    var quantity: Double?
    var unit: String?
    var quantitySource: String?
    var positionInMeal: Int
    var version: Int

    init(_ dish: Dish) {
        dishId = dish.id
        mealId = UUID()
        name = ""
        positionInMeal = 0
        version = 0
        apply(dish)
    }

    func apply(_ dish: Dish) {
        mealId = dish.mealId
        name = dish.name
        quantity = dish.quantity?.value
        unit = dish.quantity?.unit
        quantitySource = dish.quantity?.source.stored
        positionInMeal = dish.positionInMeal
        version = dish.version
    }

    func dish() -> Dish {
        Dish(
            id: dishId,
            mealId: mealId,
            name: name,
            quantity: storedQuantity(),
            positionInMeal: positionInMeal,
            version: version
        )
    }

    private func storedQuantity() -> Dish.Quantity? {
        guard let quantity, let unit,
            let source = quantitySource.flatMap(QuantitySource.init(stored:))
        else { return nil }
        return Dish.Quantity(value: quantity, unit: unit, source: source)
    }
}
