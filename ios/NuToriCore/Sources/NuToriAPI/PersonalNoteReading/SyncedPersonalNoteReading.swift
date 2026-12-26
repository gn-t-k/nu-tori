public import Foundation

public struct SyncedPersonalNoteReading: Sendable, Equatable {
    public let sentTextId: UUID
    public let changes: [Change]

    public init(sentTextId: UUID, changes: [Change]) {
        self.sentTextId = sentTextId
        self.changes = changes
    }

    public struct Change: Sendable, Equatable {
        public let id: UUID
        public let kind: Kind

        public init(id: UUID, kind: Kind) {
            self.id = id
            self.kind = kind
        }
    }

    public enum Kind: Sendable, Equatable {
        case added(personalNoteId: UUID)
        case replaced(personalNoteId: UUID, previousBody: String?)
        case removed(personalNoteId: UUID, previousBody: String?)
        case asked(personalNoteId: UUID, body: String)
        case declined
        case undone
    }
}
