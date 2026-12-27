import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedPersonalNoteReading {
    @Attribute(.unique) var sentTextId: UUID
    var changes: [StoredChange]

    init(_ reading: PersonalNoteReading) {
        sentTextId = reading.sentTextId
        changes = reading.changes.map(StoredChange.init)
    }

    func apply(_ reading: PersonalNoteReading) {
        changes = reading.changes.map(StoredChange.init)
    }

    func personalNoteReading() -> PersonalNoteReading {
        PersonalNoteReading(sentTextId: sentTextId, changes: changes.compactMap { $0.change() })
    }

    nonisolated struct StoredChange: Codable {
        var id: UUID
        var type: String
        var personalNoteId: UUID?
        var body: String?

        init(_ change: PersonalNoteReading.Change) {
            id = change.id
            switch change.kind {
            case .added(let noteId): (type, personalNoteId, body) = ("added", noteId, nil)
            case .replaced(let noteId, let previousBody):
                (type, personalNoteId, body) = ("replaced", noteId, previousBody)
            case .removed(let noteId, let previousBody):
                (type, personalNoteId, body) = ("removed", noteId, previousBody)
            case .asked(let noteId, let askedBody):
                (type, personalNoteId, body) = ("asked", noteId, askedBody)
            case .declined: (type, personalNoteId, body) = ("declined", nil, nil)
            case .undone: (type, personalNoteId, body) = ("undone", nil, nil)
            }
        }

        func change() -> PersonalNoteReading.Change? {
            kind().map { .init(id: id, kind: $0) }
        }

        private func kind() -> PersonalNoteReading.Kind? {
            switch (type, personalNoteId, body) {
            case ("added", let noteId?, _): .added(personalNoteId: noteId)
            case ("replaced", let noteId?, let body):
                .replaced(personalNoteId: noteId, previousBody: body)
            case ("removed", let noteId?, let body):
                .removed(personalNoteId: noteId, previousBody: body)
            case ("asked", let noteId?, let body?): .asked(personalNoteId: noteId, body: body)
            case ("declined", _, _): .declined
            case ("undone", _, _): .undone
            // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
            default: nil
            }
        }
    }
}
