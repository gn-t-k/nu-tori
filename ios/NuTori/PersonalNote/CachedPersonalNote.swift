import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedPersonalNote {
    @Attribute(.unique) var noteId: UUID
    var body: String
    var addedAt: Date

    init(_ note: PersonalNote) {
        noteId = note.id
        body = note.body
        addedAt = note.addedAt
    }

    func apply(_ note: PersonalNote) {
        body = note.body
        addedAt = note.addedAt
    }

    func personalNote() -> PersonalNote {
        PersonalNote(id: noteId, body: body, addedAt: addedAt)
    }
}
