public import Foundation

public struct UndeliveredRecords: Hashable, Sendable {
    public static let none = UndeliveredRecords(records: [])

    public struct Record: Hashable, Sendable {
        public let kind: RecordKindName
        public let id: UUID

        public init(kind: RecordKindName, id: UUID) {
            self.kind = kind
            self.id = id
        }
    }

    public init(records: some Sequence<Record>) {
        self.records = Set(records)
    }

    public init(pendingEntries: [PendingEntry], kinds: [any SyncedRecordKind]) {
        let writesByName = Dictionary(
            kinds.compactMap { kind in kind.writes.map { (kind.name, $0) } },
            uniquingKeysWith: { first, _ in first })
        self.init(
            records: pendingEntries.flatMap { entry in
                writesByName[entry.kind]?.undeliveredRecords(of: entry) ?? []
            })
    }

    func contains(_ item: Timeline.Item) -> Bool {
        switch item {
        case .weightRecord(let record): contains(.weightRecord, id: record.id)
        case .meal(let card):
            contains(.meal, id: card.meal.id)
                || card.contents.dishes.contains { containsDish(id: $0.dish.id, in: card) }
        case .sentText(let bubble): containsSentText(id: bubble.sentText.id)
        case .rejectedWeightLine, .rejectedMealLine, .notice, .goalSetupNotice,
            .rejectedSentTextLine, .weeklyReviewCard, .dailyGuideChangeNotice, .goalNotice,
            .missingMealQuestion,
            .reply, .personalNoteReading, .mealFeedback, .subscriptionNotice, .reminderGuide,
            .appStoreRatingGuide:
            false
        }
    }

    func containsSentText(id sentTextId: UUID) -> Bool {
        contains(.sentText, id: sentTextId)
    }

    func containsDish(id dishId: UUID, in card: MealCard?) -> Bool {
        contains(.dish, id: dishId)
            || (card?.contents.dishes.first { $0.dish.id == dishId }?.ingredients ?? [])
                .contains { contains(.ingredient, id: $0.id) }
    }

    func containsPersonalNote(id noteId: UUID) -> Bool {
        contains(.personalNote, id: noteId)
    }

    private let records: Set<Record>

    private func contains(_ kind: RecordKindName, id: UUID) -> Bool {
        records.contains(Record(kind: kind, id: id))
    }
}
