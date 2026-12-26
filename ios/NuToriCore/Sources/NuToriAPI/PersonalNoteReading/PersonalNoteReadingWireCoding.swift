import Foundation

struct PersonalNoteReadingWireCoding: RecordKindWireCoding {
    let kind = Components.Schemas.RecordKindName.personalNoteReading

    var writes: (any RecordKindWriteWireCoding)? { nil }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        guard form == .value, let sentTextId = UUID(uuidString: recordId),
            let payload = try? record.decoded(as: SyncChange.PersonalNoteReadingPayload.self)
        else { return nil }
        return .personalNoteReading(
            SyncedPersonalNoteReading(
                sentTextId: sentTextId, changes: payload.changes.compactMap(\.syncedChange)))
    }

    #if DEBUG
        func wire(of change: SyncChange) -> SyncChange.Wire? {
            guard case .personalNoteReading(let reading) = change else { return nil }
            return .value(
                id: reading.sentTextId,
                record: SyncChange.PersonalNoteReadingPayload(
                    changes: reading.changes.map(
                        SyncChange.PersonalNoteReadingPayload.Change.init)))
        }
    #endif
}

extension SyncChange {
    struct PersonalNoteReadingPayload: Decodable {
        let changes: [Change]

        struct Change: Decodable {
            let id: String
            let type: String
            let personalNoteId: String?
            let body: String?

            var syncedChange: SyncedPersonalNoteReading.Change? {
                guard let id = UUID(uuidString: id), let kind else { return nil }
                return .init(id: id, kind: kind)
            }

            private var kind: SyncedPersonalNoteReading.Kind? {
                let noteId = personalNoteId.flatMap(UUID.init(uuidString:))
                switch type {
                case "added":
                    return noteId.map { .added(personalNoteId: $0) }
                case "replaced":
                    return noteId.map { .replaced(personalNoteId: $0, previousBody: body) }
                case "removed":
                    return noteId.map { .removed(personalNoteId: $0, previousBody: body) }
                case "asked":
                    guard let noteId, let body else { return nil }
                    return .asked(personalNoteId: noteId, body: body)
                case "declined":
                    return .declined
                case "undone":
                    return .undone
                // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
                default:
                    return nil
                }
            }
        }
    }
}

#if DEBUG
    extension SyncChange.PersonalNoteReadingPayload: Encodable {}
    extension SyncChange.PersonalNoteReadingPayload.Change: Encodable {
        fileprivate init(_ change: SyncedPersonalNoteReading.Change) {
            let (type, noteId, body): (String, UUID?, String?) =
                switch change.kind {
                case .added(let noteId): ("added", noteId, nil)
                case .replaced(let noteId, let previousBody): ("replaced", noteId, previousBody)
                case .removed(let noteId, let previousBody): ("removed", noteId, previousBody)
                case .asked(let noteId, let body): ("asked", noteId, body)
                case .declined: ("declined", nil, nil)
                case .undone: ("undone", nil, nil)
                }
            self.init(
                id: change.id.canonicalString, type: type,
                personalNoteId: noteId?.canonicalString, body: body)
        }
    }
#endif
