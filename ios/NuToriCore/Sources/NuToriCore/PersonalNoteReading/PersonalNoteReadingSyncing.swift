public import Foundation
public import NuToriAPI

public struct PersonalNoteReadingSyncing: CacheApplying {
    public static let kindName = RecordKindName.personalNoteReading

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public init() {}

    public func apply(
        _ changes: [SyncChange], to cache: any KeyedRecordCache<PersonalNoteReading, UUID>
    ) throws {
        for reading in current(from: changes) {
            try cache.upsert(reading)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<PersonalNoteReading, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> [PersonalNoteReading] {
        changes.compactMap { change in
            guard case .personalNoteReading(let synced) = change else { return nil }
            return PersonalNoteReading(
                sentTextId: synced.sentTextId,
                changes: synced.changes.map {
                    .init(id: $0.id, kind: PersonalNoteReading.Kind($0.kind))
                })
        }
    }
}

extension PersonalNoteReading.Kind {
    init(_ kind: SyncedPersonalNoteReading.Kind) {
        switch kind {
        case .added(let noteId): self = .added(personalNoteId: noteId)
        case .replaced(let noteId, let previousBody):
            self = .replaced(personalNoteId: noteId, previousBody: previousBody)
        case .removed(let noteId, let previousBody):
            self = .removed(personalNoteId: noteId, previousBody: previousBody)
        case .asked(let noteId, let body): self = .asked(personalNoteId: noteId, body: body)
        case .declined: self = .declined
        case .undone: self = .undone
        }
    }
}
