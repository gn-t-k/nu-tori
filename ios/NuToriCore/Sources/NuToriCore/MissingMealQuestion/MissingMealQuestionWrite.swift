public import Foundation

public enum MissingMealQuestionWrite: PendingWriteBody {
    case answer(questionId: UUID, answer: MissingMealQuestion.Answer?)

    public static var kindName: RecordKindName { MissingMealQuestionSyncing.kindName }

    public var stored: Stored {
        switch self {
        case .answer(let questionId, let answer): .answer(questionId: questionId, answer: answer)
        }
    }

    public init?(stored: Stored) {
        switch stored {
        case .answer(let questionId, let answer):
            self = .answer(questionId: questionId, answer: answer)
        }
    }

    public enum Stored: Codable {
        case answer(questionId: UUID, answer: MissingMealQuestion.Answer?)
    }
}

public typealias PendingMissingMealQuestionWrite = Pending<MissingMealQuestionWrite>
