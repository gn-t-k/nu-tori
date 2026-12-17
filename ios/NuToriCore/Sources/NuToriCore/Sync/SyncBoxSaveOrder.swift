public import Foundation
import NuToriAPI

// 送り待ちの箱が結果を当てる保存の順（ADR-0022）
public enum SyncBoxSaveOrder {
    static let batchSize = 100

    public static func apply<Cache>(
        _ result: SyncBoxResult,
        kinds: RecordKindRegistry<Cache>,
        cache: Cache,
        savePending: (
            _ enqueuing: [PendingEntry], _ healthSyncStateUpdate: HealthSyncStateUpdate?
        ) throws -> Void,
        saveCache: (_ changeCount: Int, _ syncState: SyncState?) throws -> Void,
        removePending: (_ writeIds: Set<UUID>) throws -> Void
    ) throws {
        if !result.enqueuing.isEmpty || result.healthSyncStateUpdate != nil {
            try savePending(result.enqueuing, result.healthSyncStateUpdate)
        }
        try applyToCache(result, kinds: kinds, cache: cache, saveCache: saveCache)
        if !result.resolvedWriteIds.isEmpty {
            try removePending(Set(result.resolvedWriteIds))
        }
    }

    private static func applyToCache<Cache>(
        _ result: SyncBoxResult,
        kinds: RecordKindRegistry<Cache>,
        cache: Cache,
        saveCache: (_ changeCount: Int, _ syncState: SyncState?) throws -> Void
    ) throws {
        var batches: [(kind: any RecordKind<Cache>, changes: [SyncChange])] = []
        for group in result.kindChanges {
            guard let kind = kinds.kind(named: group.kind) else {
                throw UnknownRecordKindError.notRegistered(group.kind)
            }
            for start in stride(from: 0, to: group.changes.count, by: batchSize) {
                let end = min(start + batchSize, group.changes.count)
                batches.append((kind, Array(group.changes[start..<end])))
            }
        }
        for (index, batch) in batches.enumerated() {
            try batch.kind.apply(batch.changes, to: cache)
            let isLast = index == batches.count - 1
            try saveCache(batch.changes.count, isLast ? result.syncState : nil)
        }
        if batches.isEmpty, let syncState = result.syncState {
            try saveCache(0, syncState)
        }
    }
}
