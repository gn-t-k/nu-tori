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
    var mealCorrections: [StoredMealCorrection]

    init(_ utterance: AiUtterance) {
        utteranceId = utterance.id
        body = ""
        sentTextId = UUID()
        mealIds = []
        mealCorrections = []
        apply(utterance)
    }

    func apply(_ utterance: AiUtterance) {
        body = utterance.body
        sentTextId = utterance.sentTextId
        mealIds = utterance.mealIds
        mealCorrections = utterance.mealCorrections.map(StoredMealCorrection.init)
    }

    func aiUtterance() -> AiUtterance {
        AiUtterance(
            id: utteranceId, body: body, sentTextId: sentTextId, mealIds: mealIds,
            mealCorrections: mealCorrections.compactMap { $0.mealCorrection() })
    }

    nonisolated struct StoredMealCorrection: Codable {
        var type: String
        var recordId: UUID
        var name: String
        var toName: String?
        var unit: String?
        var fromQuantity: Double?
        var toQuantity: Double?

        init(_ correction: MealCorrection) {
            switch correction {
            case .dishQuantity(let dishId, let name, let change):
                (type, recordId, self.name) = ("dish_quantity", dishId, name)
                (unit, fromQuantity, toQuantity) = (change.unit, change.from, change.to)
            case .dishName(let dishId, let name, let toName):
                (type, recordId, self.name) = ("dish_name", dishId, name)
                self.toName = toName
            case .dishDeletion(let dishId, let name):
                (type, recordId, self.name) = ("dish_deletion", dishId, name)
            case .ingredientQuantity(let ingredientId, let name, let change):
                (type, recordId, self.name) = ("ingredient_quantity", ingredientId, name)
                (unit, fromQuantity, toQuantity) = (change.unit, change.from, change.to)
            case .ingredientDeletion(let ingredientId, let name):
                (type, recordId, self.name) = ("ingredient_deletion", ingredientId, name)
            }
        }

        func mealCorrection() -> MealCorrection? {
            switch (type, toName, quantityChange) {
            case ("dish_quantity", _, let change?):
                .dishQuantity(dishId: recordId, name: name, change: change)
            case ("dish_name", let toName?, _):
                .dishName(dishId: recordId, name: name, toName: toName)
            case ("dish_deletion", _, _): .dishDeletion(dishId: recordId, name: name)
            case ("ingredient_quantity", _, let change?):
                .ingredientQuantity(ingredientId: recordId, name: name, change: change)
            case ("ingredient_deletion", _, _):
                .ingredientDeletion(ingredientId: recordId, name: name)
            // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
            default: nil
            }
        }

        private var quantityChange: MealCorrection.QuantityChange? {
            guard let unit, let fromQuantity, let toQuantity else { return nil }
            return .init(unit: unit, from: fromQuantity, to: toQuantity)
        }
    }
}
