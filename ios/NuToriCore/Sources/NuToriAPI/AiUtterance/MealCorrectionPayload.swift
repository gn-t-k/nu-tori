import Foundation

struct MealCorrectionPayload: Decodable {
    let correction: MealCorrection?

    init(from decoder: any Decoder) throws {
        correction = (try? Fields(from: decoder))?.correction
    }

    fileprivate struct Fields: Codable {
        let type: String
        let name: String
        var dishId: String?
        var ingredientId: String?
        var unit: String?
        var fromQuantity: Double?
        var toQuantity: Double?
        var toName: String?

        var correction: MealCorrection? {
            let dishId = dishId.flatMap(UUID.init(uuidString:))
            let ingredientId = ingredientId.flatMap(UUID.init(uuidString:))
            switch type {
            case "dish_quantity":
                guard let dishId, let quantityChange else { return nil }
                return .dishQuantity(dishId: dishId, name: name, change: quantityChange)
            case "dish_name":
                guard let dishId, let toName else { return nil }
                return .dishName(dishId: dishId, name: name, toName: toName)
            case "dish_deletion":
                return dishId.map { .dishDeletion(dishId: $0, name: name) }
            case "ingredient_quantity":
                guard let ingredientId, let quantityChange else { return nil }
                return .ingredientQuantity(
                    ingredientId: ingredientId, name: name, change: quantityChange)
            case "ingredient_deletion":
                return ingredientId.map { .ingredientDeletion(ingredientId: $0, name: name) }
            // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
            default:
                return nil
            }
        }

        private var quantityChange: MealCorrection.QuantityChange? {
            guard let unit, let fromQuantity, let toQuantity else { return nil }
            return .init(unit: unit, from: fromQuantity, to: toQuantity)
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
            switch correction {
            case .dishQuantity(let dishId, let name, let change):
                self.init(
                    type: "dish_quantity", name: name, dishId: dishId.canonicalString,
                    unit: change.unit, fromQuantity: change.from, toQuantity: change.to)
            case .dishName(let dishId, let name, let toName):
                self.init(
                    type: "dish_name", name: name, dishId: dishId.canonicalString, toName: toName)
            case .dishDeletion(let dishId, let name):
                self.init(type: "dish_deletion", name: name, dishId: dishId.canonicalString)
            case .ingredientQuantity(let ingredientId, let name, let change):
                self.init(
                    type: "ingredient_quantity", name: name,
                    ingredientId: ingredientId.canonicalString,
                    unit: change.unit, fromQuantity: change.from, toQuantity: change.to)
            case .ingredientDeletion(let ingredientId, let name):
                self.init(
                    type: "ingredient_deletion", name: name,
                    ingredientId: ingredientId.canonicalString)
            }
        }
    }
#endif
