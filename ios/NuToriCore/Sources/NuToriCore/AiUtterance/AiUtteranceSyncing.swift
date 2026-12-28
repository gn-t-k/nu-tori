public import Foundation
public import NuToriAPI

public struct AiUtteranceSyncing: CacheApplying {
    public static let kindName = RecordKindName.aiUtterance

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public init() {}

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<AiUtterance, UUID>)
        throws
    {
        for utterance in current(from: changes) {
            try cache.upsert(utterance)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<AiUtterance, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> [AiUtterance] {
        changes.compactMap { change in
            guard case .aiUtterance(let synced) = change else { return nil }
            return AiUtterance(
                id: synced.id, body: synced.body, sentTextId: synced.sentTextId,
                mealIds: synced.mealIds, mealCorrections: synced.mealCorrections)
        }
    }
}
