public import Foundation
import NuToriAPI

// 送り待ちの箱が結果を当てる保存の順（ADR-0022）
public enum SyncBoxSaveOrder {
    static let batchSize = 100

    public static func apply<Cache>(
        _ result: SyncBoxResult,
        kinds: RecordKindRegistry<Cache>,
        cache: Cache,
        pendingEntries: () throws -> [PendingEntry],
        savePending: (
            _ enqueuing: [PendingEntry], _ healthSyncStateUpdate: HealthSyncStateUpdate?
        ) throws -> Void,
        saveCache: (_ changeCount: Int, _ syncState: SyncState?) throws -> Void,
        removePending: (_ writeIds: Set<UUID>) throws -> Void
    ) throws {
        if !result.enqueuing.isEmpty || result.healthSyncStateUpdate != nil {
            try savePending(result.enqueuing, result.healthSyncStateUpdate)
        }
        let resolvedWriteIds = Set(result.resolvedWriteIds)
        let unsentEntries = {
            try pendingEntries().filter { !resolvedWriteIds.contains($0.writeId) }
        }
        try applyToCache(
            result, kinds: kinds, cache: cache, unsentEntries: unsentEntries, saveCache: saveCache)
        if !resolvedWriteIds.isEmpty {
            try removePending(resolvedWriteIds)
        }
    }

    private static func applyToCache<Cache>(
        _ result: SyncBoxResult,
        kinds: RecordKindRegistry<Cache>,
        cache: Cache,
        unsentEntries: () throws -> [PendingEntry],
        saveCache: (_ changeCount: Int, _ syncState: SyncState?) throws -> Void
    ) throws {
        var batches: [(kind: any RecordKind<Cache>, changes: [SyncChange])] = []
        for group in result.kindChanges {
            guard let kind = kinds.kind(named: group.kind) else {
                throw UnknownRecordKindError.notRegistered(group.kind)
            }
            let changes =
                try kind.synced.writes?.keepingUnsent(
                    over: group.changes, unsentEntries: unsentEntries) ?? group.changes
            for batch in KindChanges.owned(by: group.kind, in: changes).batches(ofAtMost: batchSize)
            {
                batches.append((kind, batch.changes))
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
