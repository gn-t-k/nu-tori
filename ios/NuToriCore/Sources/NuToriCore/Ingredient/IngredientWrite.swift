public import Foundation

public enum IngredientWrite: PendingWriteBody {
    case update(ingredientId: UUID, quantity: Double)

    public static var kindName: RecordKindName { IngredientSyncing.kindName }

    public var stored: Stored { Stored(self) }

    public init?(stored: Stored) {
        self = stored.write()
    }

    /// キーを足すときは、無くても読める形にする（`docs/agents/sync.md`「置き場の約束」）
    public enum Stored: Codable {
        case update(ingredientId: UUID, quantity: Double)

        init(_ write: IngredientWrite) {
            switch write {
            case .update(let ingredientId, let quantity):
                self = .update(ingredientId: ingredientId, quantity: quantity)
            }
        }

        func write() -> IngredientWrite {
            switch self {
            case .update(let ingredientId, let quantity):
                .update(ingredientId: ingredientId, quantity: quantity)
            }
        }
    }
}

public typealias PendingIngredientWrite = Pending<IngredientWrite>
