import Foundation
import NuToriAPI

struct MealCorrectionTargets {
    init(cardsByMealId: [UUID: MealCard]) {
        self.cardsByMealId = cardsByMealId
        var cardsByDishId: [UUID: MealCard] = [:]
        var dishIdsByIngredientId: [UUID: UUID] = [:]
        for card in cardsByMealId.values {
            for contents in card.contents.dishes {
                cardsByDishId[contents.dish.id] = card
                for ingredient in contents.ingredients {
                    dishIdsByIngredientId[ingredient.id] = contents.dish.id
                }
            }
        }
        self.cardsByDishId = cardsByDishId
        self.dishIdsByIngredientId = dishIdsByIngredientId
    }

    func offer(of reply: AiUtterance) -> MealCorrectionOffer? {
        MealCorrectionOffer(
            lines: reply.mealCorrections.compactMap { correction in
                let isApplicable = edit(applying: correction) != nil
                guard isApplicable || isApplied(correction, referencing: reply.mealIds) else {
                    return nil
                }
                return MealCorrectionOffer.Line(
                    correction: correction,
                    dishNameOfIngredient: dishNameOfIngredient(in: correction),
                    isApplied: !isApplicable)
            })
    }

    func edit(applying correction: MealCorrection) -> UserEdit? {
        switch correction {
        case .dishQuantity(let dishId, _, let change):
            guard let offer = dishOffer(dishId), offer.editsNameAndQuantity,
                let quantity = offer.contents.dish.quantity,
                change.standing(of: quantity.value, unit: quantity.unit) == .before
            else { return nil }
            return .correctDishQuantity(offer.contents.dish, to: change.to)
        case .dishName(let dishId, let name, let toName):
            guard let offer = dishOffer(dishId), offer.editsNameAndQuantity,
                offer.contents.dish.name == name
            else { return nil }
            return .renameDish(offer.contents.dish, to: toName)
        case .dishDeletion(let dishId, let name):
            guard let offer = dishOffer(dishId), offer.deletion == .dish,
                offer.contents.dish.name == name
            else { return nil }
            return .deleteDish(offer.contents.dish)
        case .ingredientQuantity(let ingredientId, _, let change):
            guard let (ingredient, offer) = ingredientOffer(ingredientId),
                offer.offersIngredientEdits,
                change.standing(of: ingredient.quantity, unit: ingredient.unit) == .before
            else { return nil }
            return .correctIngredientQuantity(ingredient, to: change.to)
        case .ingredientDeletion(let ingredientId, _):
            guard let (ingredient, offer) = ingredientOffer(ingredientId), offer.deletesIngredients
            else { return nil }
            return .deleteIngredient(ingredient)
        }
    }

    private let cardsByMealId: [UUID: MealCard]
    private let cardsByDishId: [UUID: MealCard]
    private let dishIdsByIngredientId: [UUID: UUID]

    private func isApplied(_ correction: MealCorrection, referencing mealIds: [UUID]) -> Bool {
        switch correction {
        case .dishQuantity(let dishId, _, let change):
            guard let quantity = dishOffer(dishId)?.contents.dish.quantity else { return false }
            return change.standing(of: quantity.value, unit: quantity.unit) == .after
        case .dishName(let dishId, _, let toName):
            return dishOffer(dishId)?.contents.dish.name == toName
        case .dishDeletion(let dishId, _):
            return cardsByDishId[dishId] == nil && estimatedMeals(mealIds) != nil
        case .ingredientQuantity(let ingredientId, _, let change):
            guard let (ingredient, _) = ingredientOffer(ingredientId) else { return false }
            return change.standing(of: ingredient.quantity, unit: ingredient.unit) == .after
        case .ingredientDeletion(let ingredientId, let name):
            guard dishIdsByIngredientId[ingredientId] == nil,
                let meals = estimatedMeals(mealIds)
            else { return false }
            return !meals.contains { meal in
                meal.hasWaitingDishes
                    || meal.dishes.contains { $0.ingredients.contains { $0.name == name } }
            }
        }
    }

    private func estimatedMeals(_ mealIds: [UUID]) -> [MealContents]? {
        let meals = mealIds.compactMap { cardsByMealId[$0] }.filter {
            !$0.state.awaitsPhotoEstimation && !$0.contents.dishes.isEmpty
        }.map(\.contents)
        return meals.isEmpty || meals.count != mealIds.count ? nil : meals
    }

    private func dishOffer(_ dishId: UUID) -> MealEditOffer.DishScreenOffer? {
        cardsByDishId[dishId].flatMap {
            MealEditOffer(card: $0).dishScreen(dishId: dishId, rejectedLines: [])
        }
    }

    private func ingredientOffer(_ ingredientId: UUID) -> (
        ingredient: Ingredient, offer: MealEditOffer.DishScreenOffer
    )? {
        guard let offer = dishIdsByIngredientId[ingredientId].flatMap(dishOffer),
            let ingredient = offer.contents.ingredients.first(where: { $0.id == ingredientId })
        else { return nil }
        return (ingredient, offer)
    }

    private func dishNameOfIngredient(in correction: MealCorrection) -> String? {
        switch correction {
        case .dishQuantity, .dishName, .dishDeletion: nil
        case .ingredientQuantity(let ingredientId, _, _), .ingredientDeletion(let ingredientId, _):
            ingredientOffer(ingredientId)?.offer.contents.dish.name
        }
    }
}

extension MealCorrection.QuantityChange {
    fileprivate enum Standing {
        case before
        case after
    }

    fileprivate func standing(of quantity: Double, unit currentUnit: String) -> Standing? {
        let largestRoundingDifference = 0.0051
        let distanceFromBefore = abs(quantity - from)
        let distanceFromAfter = abs(quantity - to)
        guard currentUnit == unit,
            min(distanceFromBefore, distanceFromAfter) <= largestRoundingDifference
        else { return nil }
        return distanceFromAfter <= distanceFromBefore ? .after : .before
    }
}
