public import Foundation

public enum PersonalNoteReadingWrite: PendingWriteBody {
    case answerQuestion(sentTextId: UUID, changeId: UUID, remembers: Bool)
    case undoChange(sentTextId: UUID, changeId: UUID)

    public static var kindName: RecordKindName { PersonalNoteReadingSyncing.kindName }

    public var stored: Stored {
        switch self {
        case .answerQuestion(let sentTextId, let changeId, let remembers):
            .answerQuestion(sentTextId: sentTextId, changeId: changeId, remembers: remembers)
        case .undoChange(let sentTextId, let changeId):
            .undoChange(sentTextId: sentTextId, changeId: changeId)
        }
    }

    public init?(stored: Stored) {
        switch stored {
        case .answerQuestion(let sentTextId, let changeId, let remembers):
            self = .answerQuestion(
                sentTextId: sentTextId, changeId: changeId, remembers: remembers)
        case .undoChange(let sentTextId, let changeId):
            self = .undoChange(sentTextId: sentTextId, changeId: changeId)
        }
    }

    public enum Stored: Codable {
        case answerQuestion(sentTextId: UUID, changeId: UUID, remembers: Bool)
        case undoChange(sentTextId: UUID, changeId: UUID)
    }
}

public typealias PendingPersonalNoteReadingWrite = Pending<PersonalNoteReadingWrite>
