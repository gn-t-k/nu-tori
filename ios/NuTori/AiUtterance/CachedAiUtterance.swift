import Foundation
import NuToriAPI
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedAiUtterance {
    @Attribute(.unique) var utteranceId: UUID
    var body: String
    var sentTextId: UUID
    var mealIds: [UUID]
    var mealCorrections: [StoredMealCorrection] = []
    var mealCorrectionsUndo: String = ""

    init(_ utterance: AiUtterance) {
        utteranceId = utterance.id
        body = ""
        sentTextId = UUID()
        mealIds = []
        mealCorrections = []
        mealCorrectionsUndo = ""
        apply(utterance)
    }

    func apply(_ utterance: AiUtterance) {
        body = utterance.body
        sentTextId = utterance.sentTextId
        mealIds = utterance.mealIds
        mealCorrections = utterance.mealCorrections.map(StoredMealCorrection.init)
        mealCorrectionsUndo = utterance.mealCorrectionsUndo.rawValue
    }

    func aiUtterance() -> AiUtterance {
        AiUtterance(
            id: utteranceId, body: body, sentTextId: sentTextId, mealIds: mealIds,
            mealCorrections: mealCorrections.compactMap { $0.mealCorrection() },
            mealCorrectionsUndo: MealCorrectionsUndo(serverName: mealCorrectionsUndo))
    }

    nonisolated struct StoredMealCorrection: Codable {
        var type: String
        var mealId: UUID
        var dishId: UUID
        var name: String
        var ingredientId: UUID?
        var dishName: String?
        var toName: String?
        var unit: String?
        var fromQuantity: Double?
        var toQuantity: Double?

        init(_ correction: MealCorrection) {
            mealId = correction.mealId
            dishId = correction.dishId
            name = correction.name
            switch correction.change {
            case .dishQuantity(let quantity):
                type = "dish_quantity"
                (unit, fromQuantity, toQuantity) = (quantity.unit, quantity.from, quantity.to)
            case .dishName(let toName):
                type = "dish_name"
                self.toName = toName
            case .dishDeletion:
                type = "dish_deletion"
            case .ingredientQuantity(let ingredient, let quantity):
                type = "ingredient_quantity"
                (ingredientId, dishName) = (ingredient.ingredientId, ingredient.dishName)
                (unit, fromQuantity, toQuantity) = (quantity.unit, quantity.from, quantity.to)
            case .ingredientDeletion(let ingredient):
                type = "ingredient_deletion"
                (ingredientId, dishName) = (ingredient.ingredientId, ingredient.dishName)
            }
        }

        func mealCorrection() -> MealCorrection? {
            change.map { MealCorrection(mealId: mealId, dishId: dishId, name: name, change: $0) }
        }

        private var change: MealCorrection.Change? {
            switch (type, ingredient, quantity) {
            case ("dish_quantity", _, let quantity?): .dishQuantity(quantity)
            case ("dish_name", _, _): toName.map { .dishName(to: $0) }
            case ("dish_deletion", _, _): .dishDeletion
            case ("ingredient_quantity", let ingredient?, let quantity?):
                .ingredientQuantity(ingredient, quantity)
            case ("ingredient_deletion", let ingredient?, _): .ingredientDeletion(ingredient)
            // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
            default: nil
            }
        }

        private var quantity: MealCorrection.Quantity? {
            guard let unit, let fromQuantity, let toQuantity else { return nil }
            return .init(unit: unit, from: fromQuantity, to: toQuantity)
        }

        private var ingredient: MealCorrection.IngredientPlace? {
            guard let ingredientId, let dishName else { return nil }
            return .init(ingredientId: ingredientId, dishName: dishName)
        }
    }
}
