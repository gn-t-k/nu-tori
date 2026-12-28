public import Foundation
public import NuToriAPI

public struct MealEstimationStatusSyncing: CacheApplying {
    public static let kindName = RecordKindName.mealEstimationStatus

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public struct Current: Sendable, Equatable {
        public let statuses: [Status]
        public let removedMealIds: [UUID]
    }

    public struct Status: Sendable, Hashable {
        public let mealId: UUID
        public let status: MealEstimationStatus

        public init(mealId: UUID, status: MealEstimationStatus) {
            self.mealId = mealId
            self.status = status
        }
    }

    public init() {}

    static func removing(mealId: UUID) -> [SyncChange] {
        [.mealEstimationStatusDeletion(mealId: mealId)]
    }

    static func retrying(mealId: UUID) -> [SyncChange] {
        [.mealEstimationStatus(SyncedMealEstimationStatus(mealId: mealId, status: .retrying))]
    }

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<Status, UUID>) throws
    {
        let current = current(from: changes)
        for status in current.statuses {
            try cache.upsert(status)
        }
        for mealId in current.removedMealIds {
            try cache.remove(id: mealId)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<Status, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> Current {
        var statuses: [Status] = []
        var removedMealIds: [UUID] = []
        for change in changes {
            if case .mealEstimationStatus(let synced) = change {
                statuses.append(
                    Status(mealId: synced.mealId, status: MealEstimationStatus(synced.status)))
            } else if case .mealEstimationStatusDeletion(let mealId) = change {
                removedMealIds.append(mealId)
            }
        }
        return Current(statuses: statuses, removedMealIds: removedMealIds)
    }
}

extension MealEstimationStatus {
    init(_ status: SyncedMealEstimationStatus.Status) {
        switch status {
        case .awaitingPhotos: self = .awaitingPhotos
        case .estimating: self = .estimating
        case .retrying: self = .retrying
        case .estimated: self = .estimated
        case .noDishes: self = .noDishes
        case .deferredToNextDay: self = .deferredToNextDay
        case .awaitingSubscription: self = .awaitingSubscription
        case .failed: self = .failed
        case .failedRetryable(let notBefore): self = .failedRetryable(notBefore: notBefore)
        }
    }
}

extension MealEstimationStatusSyncing.Status: ParentKeyedStatus {
    public var parentId: UUID { mealId }
}
