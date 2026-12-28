public import Foundation

public enum AmountQuestionWrite: PendingWriteBody {
    case answer(mealId: UUID, grams: Double)

    public static var kindName: RecordKindName { AmountQuestionSyncing.kindName }

    public var stored: Stored {
        switch self {
        case .answer(let mealId, let grams): .answer(mealId: mealId, grams: grams)
        }
    }

    public init?(stored: Stored) {
        switch stored {
        case .answer(let mealId, let grams): self = .answer(mealId: mealId, grams: grams)
        }
    }

    public enum Stored: Codable {
        case answer(mealId: UUID, grams: Double)
    }
}

public typealias PendingAmountQuestionWrite = Pending<AmountQuestionWrite>
