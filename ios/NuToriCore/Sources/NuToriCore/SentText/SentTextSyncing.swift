public import Foundation
public import NuToriAPI

public struct SentTextSyncing: CacheApplying, RecordKindWrites {
    public static let kindName = RecordKindName.sentText

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { self }

    public struct Current: Sendable, Equatable {
        public let sentTexts: [SentText]
        public let removedSentTextIds: [UUID]
    }

    public init() {}

    public func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
        let pending = try PendingSentTextWrite(entry: entry)
        switch pending.write {
        case .create(let sentText):
            return .createSentText(writeId: pending.writeId, sentText: SyncedSentText(sentText))
        case .resendAsConversation(let sentTextId):
            return .resendSentTextAsConversation(writeId: pending.writeId, sentTextId: sentTextId)
        case .resend(let sentTextId):
            return .resendSentText(writeId: pending.writeId, sentTextId: sentTextId)
        case .recordAsMeal(let sentTextId):
            return .recordPhotoConversationAsMeal(
                writeId: pending.writeId, sentTextId: sentTextId)
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] {
        guard let pending = try? PendingSentTextWrite(entry: entry) else { return [] }
        return [UndeliveredRecords.Record(kind: name, id: pending.write.sentTextId)]
    }

    public func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection {
        let pending = try PendingSentTextWrite(entry: entry)
        func rejected(_ sentText: SentText, _ subject: RejectedSentTextLine.Subject)
            -> RejectedWrite
        {
            RejectedWrite(
                writeId: pending.writeId, reason: reason,
                record: .sentText(RejectedSentTextLine(sentText: sentText, subject: subject)))
        }
        let removing: [SyncChange] = [.sentTextRemoval(sentTextId: pending.write.sentTextId)]
        switch (pending.write, current) {
        case (.create(let sentText), .absent):
            return KindRejection(
                rejectedWrite: rejected(sentText, .send), removingChanges: removing)
        case (.resendAsConversation, .absent), (.resend, .absent), (.recordAsMeal, .absent):
            return KindRejection(rejectedWrite: nil, removingChanges: removing)
        case (.resendAsConversation, .value(let change)):
            return KindRejection(
                rejectedWrite: self.current(from: [change]).sentTexts.first.map {
                    rejected($0, .resendAsConversation)
                },
                removingChanges: [])
        case (.resend, .value(let change)):
            return KindRejection(
                rejectedWrite: self.current(from: [change]).sentTexts.first.map {
                    rejected($0, .resend)
                },
                removingChanges: [])
        case (.recordAsMeal, .value(let change)):
            return KindRejection(
                rejectedWrite: self.current(from: [change]).sentTexts.first.map {
                    rejected($0, .recordAsMeal)
                },
                removingChanges: [])
        case (.create, .value), (.create, .deleted), (.create, nil),
            (.resendAsConversation, .deleted),
            (.resendAsConversation, nil), (.resend, .deleted), (.resend, nil),
            (.recordAsMeal, .deleted), (.recordAsMeal, nil):
            return KindRejection.none
        }
    }

    public func sending(_ sentText: SentText, enqueuing write: PendingSentTextWrite) throws
        -> SyncBoxResult
    {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.sentText(SyncedSentText(sentText))]
        )
    }

    public func resendingAsConversation(
        sentTextId: UUID,
        meals: [Meal],
        dishes: [Dish],
        ingredients: [Ingredient],
        enqueuing write: PendingSentTextWrite
    ) throws -> SyncBoxResult {
        let mealIds = meals.filter { $0.sentTextId == sentTextId }.map(\.id)
        let dishIds = dishes.filter { mealIds.contains($0.mealId) }.map(\.id)
        let ingredientIds = ingredients.filter { dishIds.contains($0.dishId) }.map(\.id)
        let changes: [SyncChange] =
            mealIds.map { .mealDeletion(mealId: $0) }
            + mealIds.map { .mealEstimationStatusDeletion(mealId: $0) }
            + mealIds.flatMap { MealFeedbackSyncing.removing(mealId: $0) }
            + mealIds.flatMap { AmountQuestionSyncing.removing(mealId: $0) }
            + dishIds.map { .dishDeletion(dishId: $0) }
            + dishIds.map { .dishEstimationStatusDeletion(dishId: $0) }
            + ingredientIds.map { .ingredientDeletion(ingredientId: $0) }
        return SyncBoxResult(enqueuing: [try write.entry()], changes: changes)
    }

    public func resending(enqueuing write: PendingSentTextWrite) throws -> SyncBoxResult {
        SyncBoxResult(enqueuing: [try write.entry()])
    }

    public func recordingAsMeal(enqueuing write: PendingSentTextWrite) throws -> SyncBoxResult {
        SyncBoxResult(enqueuing: [try write.entry()])
    }

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<SentText, UUID>)
        throws
    {
        let current = current(from: changes)
        for record in current.sentTexts {
            try cache.upsert(record)
        }
        for recordId in current.removedSentTextIds {
            try cache.remove(id: recordId)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<SentText, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> Current {
        var sentTexts: [SentText] = []
        var removedSentTextIds: [UUID] = []
        for change in changes {
            if case .sentText(let sentText) = change {
                sentTexts.append(SentText(sentText))
            } else if case .sentTextRemoval(let sentTextId) = change {
                removedSentTextIds.append(sentTextId)
            }
        }
        return Current(sentTexts: sentTexts, removedSentTextIds: removedSentTextIds)
    }
}

extension SyncedSentText {
    init(_ sentText: SentText) {
        self.init(
            id: sentText.id, body: sentText.body, sentAt: sentText.sentAt,
            timeZone: sentText.timeZone, photoIds: sentText.photoIds)
    }
}

extension SentText {
    init(_ sentText: SyncedSentText) {
        self.init(
            id: sentText.id, body: sentText.body, sentAt: sentText.sentAt,
            timeZone: sentText.timeZone, photoIds: sentText.photoIds)
    }
}
