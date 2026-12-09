public import Foundation
public import NuToriAPI

public struct DailyGuideSyncing: CacheApplying {
    public static let kindName = RecordKindName.dailyGuide

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public init() {}

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<DailyGuide, UUID>)
        throws
    {
        for guide in current(from: changes) {
            try cache.upsert(guide)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<DailyGuide, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> [DailyGuide] {
        changes.compactMap { change in
            guard case .dailyGuide(let synced) = change else { return nil }
            return DailyGuide(synced)
        }
    }
}

extension DailyGuide {
    init?(_ guide: SyncedDailyGuide) {
        guard let effectiveDay = CalendarDay(yearMonthDay: guide.effectiveOn) else { return nil }
        self.init(
            id: guide.id,
            goalId: guide.goalId,
            expenditureEstimateId: guide.expenditureEstimateId,
            effectiveDay: effectiveDay,
            energyKilocalories: guide.energyKilocalories,
            proteinGrams: guide.proteinGrams,
            fatGrams: guide.fatGrams,
            carbohydrateGrams: guide.carbohydrateGrams,
            limitHits: guide.limitHits.map(LimitHit.init)
        )
    }
}

extension DailyGuide.LimitHit {
    init(_ limitHit: SyncedDailyGuide.LimitHit) {
        switch limitHit {
        case .weeklyChange: self = .weeklyChange
        case .requiredPace: self = .requiredPace
        case .minimumEnergy: self = .minimumEnergy
        }
    }
}
