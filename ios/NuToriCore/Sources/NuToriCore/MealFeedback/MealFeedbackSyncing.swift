public import Foundation
public import NuToriAPI

public struct MealFeedbackSyncing: CacheApplying {
    public static let kindName = RecordKindName.mealFeedback

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public init() {}

    static func removing(mealId: UUID) -> [SyncChange] {
        [.mealFeedbackDeletion(mealId: mealId)]
    }

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<MealFeedback, UUID>)
        throws
    {
        for change in changes {
            if case .mealFeedback(let synced) = change {
                try cache.upsert(
                    MealFeedback(
                        mealId: synced.mealId, body: synced.body, asksSetting: synced.asksSetting))
            } else if case .mealFeedbackDeletion(let mealId) = change {
                try cache.remove(id: mealId)
            }
        }
    }

    public func erase(_ cache: any KeyedRecordCache<MealFeedback, UUID>) throws {
        try cache.removeAll()
    }
}
