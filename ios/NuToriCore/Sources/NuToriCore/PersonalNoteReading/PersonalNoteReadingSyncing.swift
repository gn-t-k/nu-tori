public import Foundation
public import NuToriAPI

public struct PersonalNoteReadingSyncing: CacheApplying, RecordKindWrites {
    public static let kindName = RecordKindName.personalNoteReading

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { self }

    public init() {}

    public func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
        let pending = try PendingPersonalNoteReadingWrite(entry: entry)
        switch pending.write {
        case .answerQuestion(let sentTextId, let changeId, let remembers):
            return .answerPersonalNoteQuestion(
                writeId: pending.writeId, sentTextId: sentTextId, changeId: changeId,
                remembers: remembers)
        case .undoChange(let sentTextId, let changeId):
            return .undoPersonalNoteChange(
                writeId: pending.writeId, sentTextId: sentTextId, changeId: changeId)
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] { [] }

    public func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection { .none }

    public func remembering(
        changeId: UUID, in reading: PersonalNoteReading, at now: Date,
        enqueuing write: PendingPersonalNoteReadingWrite
    ) throws -> SyncBoxResult? {
        guard case .asked(let noteId, let body) = reading.change(id: changeId)?.kind else {
            return nil
        }
        let remembered = reading.replacingKind(
            ofChange: changeId, with: .added(personalNoteId: noteId))
        return SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [
                .personalNoteReading(SyncedPersonalNoteReading(remembered)),
                .personalNote(.init(id: noteId, body: body, addedAt: now)),
            ])
    }

    public func declining(
        changeId: UUID, in readings: [PersonalNoteReading], settings: AccountSettings,
        enqueuing write: PendingPersonalNoteReadingWrite
    ) throws -> SyncBoxResult? {
        guard readings.contains(where: { $0.isAsking(changeId: changeId) }) else { return nil }
        var declinedSettings = settings
        declinedSettings.remembersHealthConditions = false
        return SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: readings.compactMap { $0.decliningQuestions() }.map {
                .personalNoteReading(SyncedPersonalNoteReading($0))
            } + [.accountSettings(SyncedAccountSettings(declinedSettings))])
    }

    public func undoing(
        changeId: UUID, in reading: PersonalNoteReading, notes: [PersonalNote],
        enqueuing write: PendingPersonalNoteReadingWrite
    ) throws -> SyncBoxResult? {
        guard let kind = reading.change(id: changeId)?.kind, kind.isUndoable else { return nil }
        let undone = SyncChange.personalNoteReading(
            SyncedPersonalNoteReading(reading.replacingKind(ofChange: changeId, with: .undone)))
        return SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [undone] + [noteRestoredBeforeSync(kind, notes: notes)].compactMap(\.self))
    }

    private func noteRestoredBeforeSync(_ kind: PersonalNoteReading.Kind, notes: [PersonalNote])
        -> SyncChange?
    {
        guard case .replaced(let noteId, let previousBody?) = kind,
            let note = notes.first(where: { $0.id == noteId })
        else { return nil }
        return .personalNote(.init(id: noteId, body: previousBody, addedAt: note.addedAt))
    }

    static func forgettingPreviousBody(ofNote noteId: UUID, in readings: [PersonalNoteReading])
        -> [SyncChange]
    {
        readings.compactMap { $0.forgettingPreviousBody(ofNote: noteId) }.map {
            .personalNoteReading(SyncedPersonalNoteReading($0))
        }
    }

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

extension SyncedPersonalNoteReading {
    fileprivate init(_ reading: PersonalNoteReading) {
        self.init(
            sentTextId: reading.sentTextId,
            changes: reading.changes.map { .init(id: $0.id, kind: Kind($0.kind)) })
    }
}

extension SyncedPersonalNoteReading.Kind {
    fileprivate init(_ kind: PersonalNoteReading.Kind) {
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
