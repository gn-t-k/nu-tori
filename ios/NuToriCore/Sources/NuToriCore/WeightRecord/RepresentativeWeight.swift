import Foundation

/// サーバーの `computeDailyRepresentativeWeights` と同じ決めごとで、入力と期待値は `shared/daily-representative-weight.test-cases.json`
public struct RepresentativeWeight: Hashable, Sendable {
    public let record: WeightRecord
    public let otherRecordCount: Int

    public var day: CalendarDay {
        record.day
    }

    public static func daily(of records: [WeightRecord]) -> [RepresentativeWeight] {
        Dictionary(grouping: records, by: \.day)
            .values
            .compactMap { RepresentativeWeight(sameDayRecords: $0) }
            .sorted { $0.day < $1.day }
    }

    init?(sameDayRecords records: [WeightRecord]) {
        guard
            let first = records.min(by: {
                ($0.instant, $0.id.uuidString) < ($1.instant, $1.id.uuidString)
            })
        else {
            return nil
        }
        record = first
        otherRecordCount = records.count - 1
    }
}
