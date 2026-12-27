public import Foundation

public enum PersonalNoteWrite: PendingWriteBody {
    case create(id: UUID, body: String)
    case update(id: UUID, body: String)
    case delete(id: UUID)

    public static var kindName: RecordKindName { PersonalNoteSyncing.kindName }

    public var stored: Stored {
        switch self {
        case .create(let id, let body): .create(id: id, body: body)
        case .update(let id, let body): .update(id: id, body: body)
        case .delete(let id): .delete(id: id)
        }
    }

    public init?(stored: Stored) {
        switch stored {
        case .create(let id, let body): self = .create(id: id, body: body)
        case .update(let id, let body): self = .update(id: id, body: body)
        case .delete(let id): self = .delete(id: id)
        }
    }

    public enum Stored: Codable {
        case create(id: UUID, body: String)
        case update(id: UUID, body: String)
        case delete(id: UUID)
    }
}

public typealias PendingPersonalNoteWrite = Pending<PersonalNoteWrite>
