public import Foundation
public import NuToriAPI

public struct PersonalNoteSyncing: CacheApplying, RecordKindWrites {
    public static let kindName = RecordKindName.personalNote

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { self }

    public struct Current: Sendable, Equatable {
        public let personalNotes: [PersonalNote]
        public let deletedPersonalNoteIds: [UUID]
    }

    public init() {}

    public func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
        let pending = try PendingPersonalNoteWrite(entry: entry)
        switch pending.write {
        case .create(let id, let body):
            return .createPersonalNote(writeId: pending.writeId, personalNoteId: id, body: body)
        case .update(let id, let body):
            return .updatePersonalNote(writeId: pending.writeId, personalNoteId: id, body: body)
        case .delete(let id):
            return .deletePersonalNote(writeId: pending.writeId, personalNoteId: id)
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] {
        guard let pending = try? PendingPersonalNoteWrite(entry: entry) else { return [] }
        switch pending.write {
        case .create(let id, _), .update(let id, _):
            return [UndeliveredRecords.Record(kind: name, id: id)]
        case .delete:
            return []
        }
    }

    public func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection {
        let pending = try PendingPersonalNoteWrite(entry: entry)
        switch (pending.write, current) {
        case (.create(let id, _), .absent), (.update(let id, _), .absent):
            return KindRejection(
                rejectedWrite: nil, removingChanges: [.personalNoteDeletion(personalNoteId: id)])
        case (.create, .value), (.create, .deleted), (.create, nil), (.update, .value),
            (.update, .deleted), (.update, nil), (.delete, _):
            return KindRejection.none
        }
    }

    public func saving(
        _ note: PersonalNote, forgettingPreviousBodyIn readings: [PersonalNoteReading],
        enqueuing write: PendingPersonalNoteWrite
    ) throws -> SyncBoxResult {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [
                .personalNote(.init(id: note.id, body: note.body, addedAt: note.addedAt))
            ]
                + PersonalNoteReadingSyncing.forgettingPreviousBody(
                    ofNote: note.id, in: readings))
    }

    public func deleting(noteId: UUID, enqueuing write: PendingPersonalNoteWrite) throws
        -> SyncBoxResult
    {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.personalNoteDeletion(personalNoteId: noteId)])
    }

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
