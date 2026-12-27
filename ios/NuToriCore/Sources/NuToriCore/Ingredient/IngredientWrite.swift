public import Foundation
public import NuToriAPI

public enum IngredientWrite: PendingWriteBody {
    case update(ingredientId: UUID, quantity: Double)
    case enter(NewIngredient)
    case delete(ingredientId: UUID)

    public static var kindName: RecordKindName { IngredientSyncing.kindName }

    public var stored: Stored { Stored(self) }

    public init?(stored: Stored) {
        self = stored.write()
    }

    // キーを足すときは、無くても読める形にする（`docs/agents/sync.md`「置き場の約束」）
    public enum Stored: Codable {
        case update(ingredientId: UUID, quantity: Double)
        case enter(StoredNewIngredient)
        case delete(ingredientId: UUID)

        init(_ write: IngredientWrite) {
            switch write {
            case .update(let ingredientId, let quantity):
                self = .update(ingredientId: ingredientId, quantity: quantity)
            case .enter(let ingredient): self = .enter(StoredNewIngredient(ingredient))
            case .delete(let ingredientId): self = .delete(ingredientId: ingredientId)
            }
        }

        func write() -> IngredientWrite {
            switch self {
            case .update(let ingredientId, let quantity):
                .update(ingredientId: ingredientId, quantity: quantity)
            case .enter(let stored): .enter(stored.newIngredient())
            case .delete(let ingredientId): .delete(ingredientId: ingredientId)
            }
        }
    }

    public struct StoredNewIngredient: Codable {
        let id: UUID
        let dishId: UUID
        let name: String
        let quantity: Double
        let unit: String
        let nutrients: [String: Double]
        let positionInDish: Int
        let replacedIngredientIds: [UUID]

        init(_ ingredient: NewIngredient) {
            id = ingredient.id
            dishId = ingredient.dishId
            name = ingredient.name
            quantity = ingredient.quantity
            unit = ingredient.unit
            nutrients = ingredient.nutrients
            positionInDish = ingredient.positionInDish
            replacedIngredientIds = ingredient.replacedIngredientIds
        }

        func newIngredient() -> NewIngredient {
            NewIngredient(
                id: id, dishId: dishId, name: name, quantity: quantity, unit: unit,
                nutrients: nutrients, positionInDish: positionInDish,
                replacedIngredientIds: replacedIngredientIds)
        }
    }
}

public typealias PendingIngredientWrite = Pending<IngredientWrite>
