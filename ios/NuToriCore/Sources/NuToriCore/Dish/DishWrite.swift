public import Foundation
public import NuToriAPI

public enum DishWrite: PendingWriteBody {
    case create(NewDish)
    case update(DishCorrection)
    case rename(DishCorrection)
    case delete(dishId: UUID)
    case estimateIngredient(IngredientEstimateRequest)

    public static var kindName: RecordKindName { DishSyncing.kindName }

    public var stored: Stored { Stored(self) }

    public init?(stored: Stored) {
        self = stored.write()
    }

    // キーを足すときは、無くても読める形にする（`docs/agents/sync.md`「置き場の約束」）
    public enum Stored: Codable {
        case create(StoredNewDish)
        case update(StoredCorrection)
        case rename(StoredCorrection)
        case delete(dishId: UUID)
        case estimateIngredient(StoredIngredientEstimateRequest)

        init(_ write: DishWrite) {
            switch write {
            case .create(let dish): self = .create(StoredNewDish(dish))
            case .update(let correction): self = .update(StoredCorrection(correction))
            case .rename(let correction): self = .rename(StoredCorrection(correction))
            case .delete(let dishId): self = .delete(dishId: dishId)
            case .estimateIngredient(let request):
                self = .estimateIngredient(StoredIngredientEstimateRequest(request))
            }
        }

        func write() -> DishWrite {
            switch self {
            case .create(let stored): .create(stored.newDish())
            case .update(let stored): .update(stored.correction())
            case .rename(let stored): .rename(stored.correction())
            case .delete(let dishId): .delete(dishId: dishId)
            case .estimateIngredient(let stored): .estimateIngredient(stored.request())
            }
        }
    }

    public struct StoredNewDish: Codable {
        let id: UUID
        let mealId: UUID
        let name: String
        let positionInMeal: Int

        init(_ dish: NewDish) {
            id = dish.id
            mealId = dish.mealId
            name = dish.name
            positionInMeal = dish.positionInMeal
        }

        func newDish() -> NewDish {
            NewDish(id: id, mealId: mealId, name: name, positionInMeal: positionInMeal)
        }
    }

    public struct StoredIngredientEstimateRequest: Codable {
        let dishId: UUID
        let name: String
        let amount: String?

        init(_ request: IngredientEstimateRequest) {
            dishId = request.dishId
            name = request.name
            amount = request.amount
        }

        func request() -> IngredientEstimateRequest {
            IngredientEstimateRequest(dishId: dishId, name: name, amount: amount)
        }
    }

    public struct StoredCorrection: Codable {
        let id: UUID
        let name: String
        let quantity: StoredQuantity?

        init(_ correction: DishCorrection) {
            id = correction.id
            name = correction.name
            quantity = correction.quantity.map(StoredQuantity.init)
        }

        func correction() -> DishCorrection {
            DishCorrection(id: id, name: name, quantity: quantity?.quantity())
        }
    }

    public struct StoredQuantity: Codable {
        let value: Double
        let proportionedIngredients: [StoredProportionedIngredient]

        init(_ quantity: DishCorrection.Quantity) {
            value = quantity.value
            proportionedIngredients = quantity.proportionedIngredients.map {
                StoredProportionedIngredient(ingredientId: $0.ingredientId, quantity: $0.quantity)
            }
        }

        func quantity() -> DishCorrection.Quantity {
            DishCorrection.Quantity(
                value: value,
                proportionedIngredients: proportionedIngredients.map {
                    DishCorrection.ProportionedIngredient(
                        ingredientId: $0.ingredientId, quantity: $0.quantity)
                })
        }
    }

    public struct StoredProportionedIngredient: Codable {
        let ingredientId: UUID
        let quantity: Double
    }
}

public typealias PendingDishWrite = Pending<DishWrite>
