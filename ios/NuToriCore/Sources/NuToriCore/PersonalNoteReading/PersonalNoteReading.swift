public import Foundation

public struct PersonalNoteReading: Hashable, Sendable {
    public let sentTextId: UUID
    public let changes: [Change]

    public init(sentTextId: UUID, changes: [Change]) {
        self.sentTextId = sentTextId
        self.changes = changes
    }

    func change(id: UUID) -> Change? {
        changes.first { $0.id == id }
    }

    func isAsking(changeId: UUID) -> Bool {
        change(id: changeId)?.kind.isQuestion ?? false
    }

    func replacingKind(ofChange changeId: UUID, with kind: Kind) -> PersonalNoteReading {
        PersonalNoteReading(
            sentTextId: sentTextId,
            changes: changes.map { $0.id == changeId ? Change(id: changeId, kind: kind) : $0 })
    }

    func decliningQuestions() -> PersonalNoteReading? {
        guard changes.contains(where: { $0.kind.isQuestion }) else { return nil }
        return PersonalNoteReading(
            sentTextId: sentTextId,
            changes: changes.map { $0.kind.isQuestion ? Change(id: $0.id, kind: .declined) : $0 })
    }

    func forgettingPreviousBody(ofNote noteId: UUID) -> PersonalNoteReading? {
        let forgotten = changes.map { change in
            if case .replaced(noteId, .some) = change.kind {
                Change(id: change.id, kind: .replaced(personalNoteId: noteId, previousBody: nil))
            } else {
                change
            }
        }
        return forgotten == changes
            ? nil : PersonalNoteReading(sentTextId: sentTextId, changes: forgotten)
    }

    public struct Change: Hashable, Sendable, Identifiable {
        public let id: UUID
        public let kind: Kind

        public init(id: UUID, kind: Kind) {
            self.id = id
            self.kind = kind
        }
    }

    public enum Kind: Hashable, Sendable {
        case added(personalNoteId: UUID)
        case replaced(personalNoteId: UUID, previousBody: String?)
        case removed(personalNoteId: UUID, previousBody: String?)
        case asked(personalNoteId: UUID, body: String)
        case declined
        case undone

        var isUndoable: Bool {
            switch self {
            case .replaced(_, let previousBody), .removed(_, let previousBody): previousBody != nil
            case .added, .asked, .declined, .undone: false
            }
        }

        fileprivate var isQuestion: Bool {
            if case .asked = self { true } else { false }
        }
    }
}
