public import Foundation
public import NuToriAPI

public struct ExpenditureEstimateSyncing: CacheApplying {
    public static let kindName = RecordKindName.expenditureEstimate

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public init() {}

    public func apply(
        _ changes: [SyncChange], to cache: any KeyedRecordCache<ExpenditureEstimate, UUID>
    ) throws {
        for estimate in current(from: changes) {
            try cache.upsert(estimate)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<ExpenditureEstimate, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> [ExpenditureEstimate] {
        changes.compactMap { change in
            guard case .expenditureEstimate(let synced) = change else { return nil }
            return ExpenditureEstimate(synced)
        }
    }
}

extension ExpenditureEstimate {
    init?(_ estimate: SyncedExpenditureEstimate) {
        guard let effectiveDay = CalendarDay(yearMonthDay: estimate.effectiveOn) else {
            return nil
        }
        self.init(
            id: estimate.id,
            effectiveDay: effectiveDay,
            expenditureKilocalories: estimate.expenditureKilocalories,
            estimatedAt: estimate.estimatedAt,
            initialSource: estimate.initialSource.map(InitialSource.init)
        )
    }
}

extension ExpenditureEstimate.InitialSource {
    init(_ source: SyncedExpenditureEstimate.InitialSource) {
        switch source {
        case .backCalculated: self = .backCalculated
        case .formula: self = .formula
        }
    }
}
