import Foundation

struct PersonalNoteWireCoding: RecordKindWireCoding {
    let kind = Components.Schemas.RecordKindName.personalNote

    var writes: (any RecordKindWriteWireCoding)? { nil }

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

    #if DEBUG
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
