import Foundation

public enum RecordListItem<Record: Hashable & Sendable>: Hashable, Sendable {
    case record(Record, below: [RejectedMealLine])
    case rejected(RejectedMealLine)

    public var record: Record? {
        if case .record(let record, _) = self { record } else { nil }
    }

    public var lines: [RejectedMealLine] {
        switch self {
        case .record(_, let below): below
        case .rejected(let line): [line]
        }
    }

    static func interleaving(
        _ records: [(position: Int, record: Record, below: [RejectedMealLine])],
        _ lines: [(position: Int, line: RejectedMealLine)]
    ) -> [RecordListItem] {
        var items: [RecordListItem] = []
        var remaining = lines
        for record in records {
            let before = remaining.filter { $0.position < record.position }
            remaining.removeAll { $0.position < record.position }
            items += before.map { .rejected($0.line) }
            items.append(.record(record.record, below: record.below))
        }
        return items + remaining.map { .rejected($0.line) }
    }

    fileprivate func rowId(recordId: (Record) -> UUID) -> String {
        switch self {
        case .record(let record, _): "record-\(recordId(record).uuidString)"
        case .rejected(let line): "rejected-\(line.recordId.uuidString)"
        }
    }
}

extension RecordListItem where Record == DishContents {
    public var dish: DishContents? { record }

    public var rowId: String { rowId { $0.dish.id } }
}

extension RecordListItem where Record == Ingredient {
    public var ingredient: Ingredient? { record }

    public var rowId: String { rowId { $0.id } }
}
