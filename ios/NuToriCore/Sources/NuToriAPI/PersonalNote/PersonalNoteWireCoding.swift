import Foundation

struct PersonalNoteWireCoding: RecordKindWriteWireCoding {
    let kind = Components.Schemas.RecordKindName.personalNote

    var writes: (any RecordKindWriteWireCoding)? { self }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.PersonalNotePayload.self).syncedPersonalNote)
                .map { .personalNote($0) }
        case .deletion:
            UUID(uuidString: recordId).map { .personalNoteDeletion(personalNoteId: $0) }
        case .absence: nil
        }
    }

    func wire(of write: SyncWrite) -> SyncWrite.Wire? {
        if case .createPersonalNote(let writeId, let personalNoteId, let body) = write {
            return .init(
                recordId: personalNoteId,
                body: .createPersonalNote(
                    .init(
                        id: writeId.canonicalString, _type: .createPersonalNote,
                        personalNote: .init(id: personalNoteId.canonicalString, body: body))))
        }
        if case .updatePersonalNote(let writeId, let personalNoteId, let body) = write {
            return .init(
                recordId: personalNoteId,
                body: .updatePersonalNote(
                    .init(
                        id: writeId.canonicalString, _type: .updatePersonalNote,
                        personalNote: .init(id: personalNoteId.canonicalString, body: body))))
        }
        if case .deletePersonalNote(let writeId, let personalNoteId) = write {
            return .init(
                recordId: personalNoteId,
                body: .deletePersonalNote(
                    .init(
                        id: writeId.canonicalString, _type: .deletePersonalNote,
                        personalNoteId: personalNoteId.canonicalString)))
        }
        return nil
    }

    #if DEBUG
        func sentWrite(_ wire: Components.Schemas.SyncWrite) throws -> SyncWrite? {
            if case .createPersonalNote(let write) = wire {
                return .createPersonalNote(
                    writeId: try uuid(write.id),
                    personalNoteId: try uuid(write.personalNote.id),
                    body: write.personalNote.body)
            }
            if case .updatePersonalNote(let write) = wire {
                return .updatePersonalNote(
                    writeId: try uuid(write.id),
                    personalNoteId: try uuid(write.personalNote.id),
                    body: write.personalNote.body)
            }
            if case .deletePersonalNote(let write) = wire {
                return .deletePersonalNote(
                    writeId: try uuid(write.id),
                    personalNoteId: try uuid(write.personalNoteId))
            }
            return nil
        }

        func wire(of change: SyncChange) -> SyncChange.Wire? {
            if case .personalNote(let note) = change {
                return .value(
                    id: note.id,
                    record: SyncChange.PersonalNotePayload(
                        id: note.id.canonicalString, body: note.body,
                        addedAt: note.addedAt.millisecondsSince1970))
            }
            if case .personalNoteDeletion(let personalNoteId) = change {
                return .deletion(id: personalNoteId)
            }
            return nil
        }
    #endif
}

extension SyncChange {
    struct PersonalNotePayload: Decodable {
        let id: String
        let body: String
        let addedAt: Int

        var syncedPersonalNote: SyncedPersonalNote? {
            guard let id = UUID(uuidString: id) else { return nil }
            return SyncedPersonalNote(
                id: id, body: body, addedAt: Date(millisecondsSince1970: addedAt))
        }
    }
}

#if DEBUG
    extension SyncChange.PersonalNotePayload: Encodable {}
#endif
