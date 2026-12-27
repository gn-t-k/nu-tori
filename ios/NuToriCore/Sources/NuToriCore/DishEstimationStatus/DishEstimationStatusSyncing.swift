public import Foundation
public import NuToriAPI

public struct DishEstimationStatusSyncing: CacheApplying {
    public static let kindName = RecordKindName.dishEstimationStatus

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public struct Current: Sendable, Equatable {
        public let statuses: [Status]
        public let removedDishIds: [UUID]
    }

    public struct Status: Sendable, Hashable {
        public let dishId: UUID
        public let status: DishEstimationStatus

        public init(dishId: UUID, status: DishEstimationStatus) {
            self.dishId = dishId
            self.status = status
        }
    }

    public init() {}

    static func removing(dishId: UUID) -> [SyncChange] {
        [.dishEstimationStatusDeletion(dishId: dishId)]
    }

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<Status, UUID>) throws
    {
        let current = current(from: changes)
        for status in current.statuses {
            try cache.upsert(status)
        }
        for dishId in current.removedDishIds {
            try cache.remove(id: dishId)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<Status, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> Current {
        var statuses: [Status] = []
        var removedDishIds: [UUID] = []
        for change in changes {
            if case .dishEstimationStatus(let synced) = change {
                statuses.append(
                    Status(dishId: synced.dishId, status: DishEstimationStatus(synced)))
            } else if case .dishEstimationStatusDeletion(let dishId) = change {
                removedDishIds.append(dishId)
            }
        }
        return Current(statuses: statuses, removedDishIds: removedDishIds)
    }
}

extension DishEstimationStatus {
    init(_ synced: SyncedDishEstimationStatus) {
        self.init(
            stage: Stage(synced.status),
            ingredientAddition: synced.ingredientAddition.map {
                IngredientAddition(name: $0.name, failed: $0.failed)
            })
    }
}

extension DishEstimationStatus.Stage {
    init(_ status: SyncedDishEstimationStatus.Status) {
        switch status {
        case .estimating: self = .estimating
        case .deferredToNextDay: self = .deferredToNextDay
        case .awaitingSubscription: self = .awaitingSubscription
        case .estimated: self = .estimated
        case .noDishes: self = .noDishes
        case .failed: self = .failed
        }
    }
}

extension DishEstimationStatusSyncing.Status: ParentKeyedStatus {
    public var parentId: UUID { dishId }
}
