import Foundation

public struct PersonalNoteList: Sendable {
    public static let empty = PersonalNoteList(notes: [], undelivered: .none)

    public let items: [Item]

    public init(notes: [PersonalNote], undelivered: UndeliveredRecords) {
        items = notes.sorted { ($0.addedAt, $0.id.uuidString) < ($1.addedAt, $1.id.uuidString) }
            .map { Item(note: $0, isUndelivered: undelivered.containsPersonalNote(id: $0.id)) }
    }

    public struct Item: Sendable {
        public let note: PersonalNote
        public let isUndelivered: Bool
    }

    public var exceededLimitForAdding: PersonalNoteLimit? { exceededLimit(saving: "", over: nil) }

    public func exceededLimit(saving typedBody: String, over note: PersonalNote?)
        -> PersonalNoteLimit?
    {
        PersonalNoteLimit.exceeded(
            saving: typedBody.trimmingCharacters(in: .whitespacesAndNewlines), over: note?.id,
            in: items.map(\.note))
    }
}
