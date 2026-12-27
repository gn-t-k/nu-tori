import Foundation
public import NuToriAPI

public struct DishEdit: Sendable, Equatable {
    public let dish: Dish
    public let correction: DishCorrection
    public let change: Change

    public enum Change: Sendable, Equatable {
        case renamed
        case quantityCorrected(proportioned: [Ingredient])
    }

    public var ingredients: [Ingredient] {
        switch change {
        case .renamed: []
        case .quantityCorrected(let proportioned): proportioned
        }
    }

    public var write: DishWrite {
        switch change {
        case .renamed: .rename(correction)
        case .quantityCorrected: .update(correction)
        }
    }

    public static func correctingQuantity(
        of dish: Dish, ingredients: [Ingredient], to value: Double
    ) -> DishEdit? {
        guard let quantity = dish.quantity, AcceptedRange.dishQuantity.bounds.contains(value),
            value != quantity.value
        else { return nil }
        let ratio = value / quantity.value
        let proportioned = ingredientsInOrder(of: dish, among: ingredients).map {
            $0.withQuantity($0.quantity * ratio, source: $0.quantitySource)
        }
        let corrected = dish.with(
            name: dish.name,
            quantity: Dish.Quantity(value: value, unit: quantity.unit, source: .corrected))
        return DishEdit(
            dish: corrected,
            correction: correction(of: corrected, ingredients: proportioned),
            change: .quantityCorrected(proportioned: proportioned))
    }

    public static func renaming(_ dish: Dish, to typedName: String) -> DishEdit? {
        guard let name = Dish.acceptedName(typed: typedName), name != dish.name else { return nil }
        let renamed = dish.with(name: name, quantity: dish.quantity)
        return DishEdit(
            dish: renamed,
            correction: DishCorrection(id: dish.id, name: name, quantity: nil),
            change: .renamed)
    }

    private static func correction(of dish: Dish, ingredients: [Ingredient]) -> DishCorrection {
        DishCorrection(
            id: dish.id,
            name: dish.name,
            quantity: dish.quantity.map { quantity in
                DishCorrection.Quantity(
                    value: quantity.value,
                    proportionedIngredients: ingredients.map {
                        DishCorrection.ProportionedIngredient(
                            ingredientId: $0.id, quantity: $0.quantity)
                    })
            })
    }

    private static func ingredientsInOrder(of dish: Dish, among ingredients: [Ingredient])
        -> [Ingredient]
    {
        ingredients.filter { $0.dishId == dish.id }.sortedInDishOrder()
    }
}

extension Dish {
    func with(name: String, quantity: Quantity?) -> Dish {
        Dish(
            id: id, mealId: mealId, name: name, quantity: quantity,
            positionInMeal: positionInMeal, version: version)
    }
}

extension Ingredient {
    func withQuantity(_ quantity: Double, source: QuantitySource) -> Ingredient {
        Ingredient(
            id: id, dishId: dishId, name: name, quantity: quantity, quantitySource: source,
            unit: unit, edibleGramsPerUnit: edibleGramsPerUnit, positionInDish: positionInDish,
            nutrientSource: nutrientSource, nutrients: nutrients, addedByUser: addedByUser)
    }
}
