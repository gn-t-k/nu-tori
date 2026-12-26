public import Foundation
public import NuToriAPI

public struct PersonalNoteSyncing: CacheApplying {
    public static let kindName = RecordKindName.personalNote

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public struct Current: Sendable, Equatable {
        public let personalNotes: [PersonalNote]
        public let deletedPersonalNoteIds: [UUID]
    }

    public init() {}

    public func apply(
        _ changes: [SyncChange], to cache: any KeyedRecordCache<PersonalNote, UUID>
    ) throws {
        let current = current(from: changes)
        for note in current.personalNotes {
            try cache.upsert(note)
        }
        for noteId in current.deletedPersonalNoteIds {
            try cache.remove(id: noteId)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<PersonalNote, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> Current {
        var personalNotes: [PersonalNote] = []
        var deletedPersonalNoteIds: [UUID] = []
        for change in changes {
            if case .personalNote(let synced) = change {
                personalNotes.append(
                    PersonalNote(id: synced.id, body: synced.body, addedAt: synced.addedAt))
            } else if case .personalNoteDeletion(let noteId) = change {
                deletedPersonalNoteIds.append(noteId)
            }
        }
        return Current(
            personalNotes: personalNotes, deletedPersonalNoteIds: deletedPersonalNoteIds)
    }
}
