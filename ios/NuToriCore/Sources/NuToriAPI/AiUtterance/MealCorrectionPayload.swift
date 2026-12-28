import Foundation

struct MealCorrectionPayload: Decodable {
    let correction: MealCorrection?

    init(from decoder: any Decoder) throws {
        correction = (try? Fields(from: decoder))?.correction
    }

    fileprivate struct Fields: Codable {
        let type: String
        let mealId: String
        let dishId: String
        let name: String
        var ingredientId: String?
        var dishName: String?
        var unit: String?
        var fromQuantity: Double?
        var toQuantity: Double?
        var toName: String?

        var correction: MealCorrection? {
            guard let mealId = UUID(uuidString: mealId), let dishId = UUID(uuidString: dishId),
                let change
            else { return nil }
            return MealCorrection(mealId: mealId, dishId: dishId, name: name, change: change)
        }

        private var change: MealCorrection.Change? {
            switch type {
            case "dish_quantity": quantity.map { .dishQuantity($0) }
            case "dish_name": toName.map { .dishName(to: $0) }
            case "dish_deletion": .dishDeletion
            case "ingredient_quantity":
                if let ingredient, let quantity {
                    .ingredientQuantity(ingredient, quantity)
                } else {
                    nil
                }
            case "ingredient_deletion": ingredient.map { .ingredientDeletion($0) }
            // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
            default: nil
            }
        }

        private var quantity: MealCorrection.Quantity? {
            guard let unit, let fromQuantity, let toQuantity else { return nil }
            return .init(unit: unit, from: fromQuantity, to: toQuantity)
        }

        private var ingredient: MealCorrection.IngredientPlace? {
            guard let ingredientId = ingredientId.flatMap(UUID.init(uuidString:)), let dishName
            else { return nil }
            return .init(ingredientId: ingredientId, dishName: dishName)
        }
    }
}

#if DEBUG
    extension MealCorrectionPayload: Encodable {
        init(_ correction: MealCorrection) {
            self.correction = correction
        }

        func encode(to encoder: any Encoder) throws {
            try correction.map(Fields.init)?.encode(to: encoder)
        }
    }

    extension MealCorrectionPayload.Fields {
        fileprivate init(_ correction: MealCorrection) {
            let type =
                switch correction.change {
                case .dishQuantity: "dish_quantity"
                case .dishName: "dish_name"
                case .dishDeletion: "dish_deletion"
                case .ingredientQuantity: "ingredient_quantity"
                case .ingredientDeletion: "ingredient_deletion"
                }
            self.init(
                type: type, mealId: correction.mealId.canonicalString,
                dishId: correction.dishId.canonicalString, name: correction.name)
            switch correction.change {
            case .dishQuantity(let quantity): fill(quantity)
            case .dishName(let toName): self.toName = toName
            case .dishDeletion: break
            case .ingredientQuantity(let ingredient, let quantity):
                fill(ingredient)
                fill(quantity)
            case .ingredientDeletion(let ingredient): fill(ingredient)
            }
        }

        private mutating func fill(_ quantity: MealCorrection.Quantity) {
            unit = quantity.unit
            fromQuantity = quantity.from
            toQuantity = quantity.to
        }

        private mutating func fill(_ ingredient: MealCorrection.IngredientPlace) {
            ingredientId = ingredient.ingredientId.canonicalString
            dishName = ingredient.dishName
        }
    }
#endif
