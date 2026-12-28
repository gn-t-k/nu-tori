import Foundation
public import NuToriAPI

public enum ReplyMealCorrections: Hashable, Sendable {
    case corrected([MealCorrection], canUndo: Bool)
    case undone

    init?(
        of reply: AiUtterance, in cardsByMealId: [UUID: MealCard], undelivered: UndeliveredRecords
    ) {
        let corrections = reply.mealCorrections
        guard !corrections.isEmpty else { return nil }
        switch reply.mealCorrectionsUndo {
        case .undone: self = .undone
        case .unavailable: self = .corrected(corrections, canUndo: false)
        case .available:
            let hasMeal = corrections.contains { cardsByMealId[$0.mealId] != nil }
            let hasUnsentEdit = corrections.contains {
                undelivered.containsDish(id: $0.dishId, in: cardsByMealId[$0.mealId])
            }
            self = .corrected(corrections, canUndo: hasMeal && !hasUnsentEdit)
        }
    }
}

extension MealCorrection {
    public var dishNameOfIngredient: String? {
        switch change {
        case .dishQuantity, .dishName, .dishDeletion: nil
        case .ingredientQuantity(let ingredient, _), .ingredientDeletion(let ingredient):
            ingredient.dishName
        }
    }

    public var text: String {
        switch change {
        case .dishQuantity(let quantity), .ingredientQuantity(_, let quantity):
            "\(name)  \(quantity.fromText) → \(quantity.toText)"
        case .dishName(let toName): "\(name) → \(toName)"
        case .dishDeletion, .ingredientDeletion: "\(name) を消しました"
        }
    }

    public var spokenText: String {
        let place = dishNameOfIngredient.map { "\($0)の" } ?? ""
        return switch change {
        case .dishQuantity(let quantity), .ingredientQuantity(_, let quantity):
            "\(place)\(name)を\(quantity.fromText)から\(quantity.toText)に直しました"
        case .dishName(let toName): "\(name)を\(toName)に直しました"
        case .dishDeletion, .ingredientDeletion: "\(place)\(name)を消しました"
        }
    }
}

extension MealCorrection.Quantity {
    fileprivate var fromText: String { NutritionText.quantity(from, unit: unit) }
    fileprivate var toText: String { NutritionText.quantity(to, unit: unit) }
}
