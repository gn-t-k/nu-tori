import Foundation
import NuToriAPI

struct MealCorrectionUndo {
    let quantities: [RestoredQuantity]

    enum RestoredQuantity {
        case dish(Dish, to: Double)
        case ingredient(Ingredient, to: Double)
    }

    init?(of corrections: [MealCorrection], in cardsByMealId: [UUID: MealCard]) {
        let dishIdsRestoredByServer = Set(
            corrections.filter { !$0.changesOnlyQuantity }.map(\.dishId))
        var quantities: [RestoredQuantity] = []
        var restoresOnServer = false
        for correction in corrections {
            guard let card = cardsByMealId[correction.mealId] else { continue }
            let dish = card.contents.dishes.first { $0.dish.id == correction.dishId }
            guard correction.stands(in: dish) else { continue }
            if dishIdsRestoredByServer.contains(correction.dishId) {
                restoresOnServer = true
                continue
            }
            guard let dish, let quantity = correction.restoredQuantity(in: dish) else { continue }
            let offer = MealEditOffer(card: card).dishScreen(
                dishId: correction.dishId, rejectedLines: [])
            guard offer?.editsNameAndQuantity == true else { return nil }
            quantities.append(quantity)
        }
        guard restoresOnServer || !quantities.isEmpty else { return nil }
        self.quantities = quantities
    }
}

extension MealCorrection {
    fileprivate var changesOnlyQuantity: Bool {
        switch change {
        case .dishQuantity, .ingredientQuantity: true
        case .dishName, .dishDeletion, .ingredientDeletion: false
        }
    }

    fileprivate func stands(in dish: DishContents?) -> Bool {
        guard let dish else { return change == .dishDeletion }
        switch change {
        case .dishQuantity(let change):
            return dish.dish.quantity.map { change.isReached(by: $0.value, unit: $0.unit) } ?? false
        case .dishName(let toName):
            return dish.dish.name == toName
        case .dishDeletion:
            return false
        case .ingredientQuantity(let place, let change):
            return dish.ingredient(at: place).map {
                change.isReached(by: $0.quantity, unit: $0.unit)
            } ?? false
        case .ingredientDeletion(let place):
            return dish.ingredient(at: place) == nil
        }
    }

    fileprivate func restoredQuantity(in dish: DishContents)
        -> MealCorrectionUndo.RestoredQuantity?
    {
        switch change {
        case .dishQuantity(let change):
            .dish(dish.dish, to: change.from)
        case .ingredientQuantity(let place, let change):
            dish.ingredient(at: place).map { .ingredient($0, to: change.from) }
        case .dishName, .dishDeletion, .ingredientDeletion:
            nil
        }
    }
}

extension DishContents {
    fileprivate func ingredient(at place: MealCorrection.IngredientPlace) -> Ingredient? {
        ingredients.first { $0.id == place.ingredientId }
    }
}

extension MealCorrection.Quantity {
    fileprivate func isReached(by quantity: Double, unit currentUnit: String) -> Bool {
        let largestRoundingDifference = 0.0051
        let distance = abs(quantity - to)
        return currentUnit == unit && distance <= largestRoundingDifference
            && distance <= abs(quantity - from)
    }
}
