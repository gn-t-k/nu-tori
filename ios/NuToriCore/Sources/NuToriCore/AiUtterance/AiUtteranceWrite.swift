public import Foundation

public enum AiUtteranceWrite: PendingWriteBody {
    case undoMealCorrections(aiUtteranceId: UUID)

    public static var kindName: RecordKindName { AiUtteranceSyncing.kindName }

    public var stored: Stored {
        switch self {
        case .undoMealCorrections(let aiUtteranceId):
            .undoMealCorrections(aiUtteranceId: aiUtteranceId)
        }
    }

    public init?(stored: Stored) {
        switch stored {
        case .undoMealCorrections(let aiUtteranceId):
            self = .undoMealCorrections(aiUtteranceId: aiUtteranceId)
        }
    }

    public enum Stored: Codable {
        case undoMealCorrections(aiUtteranceId: UUID)
    }
}

public typealias PendingAiUtteranceWrite = Pending<AiUtteranceWrite>
