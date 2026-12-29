public import Foundation
public import NuToriAPI

public struct SyncBoxResult: Sendable, Equatable {
    public let enqueuing: [PendingEntry]
    public let resolvedWriteIds: [UUID]
    public let kindChanges: [KindChanges]
    public let syncState: SyncState?
    public let healthSyncStateUpdate: HealthSyncStateUpdate?

    public init(
        enqueuing: [PendingEntry] = [],
        resolvedWriteIds: [UUID] = [],
        kindChanges: [KindChanges] = [],
        // swiftlint:disable:next no_nil_default_argument - nil は空の配列と同じく「書かない」を表し、結果はどれも一部の欄だけを持つので無い欄を省いて組む
        syncState: SyncState? = nil,
        // swiftlint:disable:next no_nil_default_argument - nil は空の配列と同じく「書かない」を表し、結果はどれも一部の欄だけを持つので無い欄を省いて組む
        healthSyncStateUpdate: HealthSyncStateUpdate? = nil
    ) {
        self.enqueuing = enqueuing
        self.resolvedWriteIds = resolvedWriteIds
        self.kindChanges = kindChanges
        self.syncState = syncState
        self.healthSyncStateUpdate = healthSyncStateUpdate
    }

    public init(
        enqueuing: [PendingEntry] = [],
        changes: [SyncChange],
        // swiftlint:disable:next no_nil_default_argument - nil は空の配列と同じく「書かない」を表し、結果はどれも一部の欄だけを持つので無い欄を省いて組む
        healthSyncStateUpdate: HealthSyncStateUpdate? = nil
    ) {
        self.init(
            enqueuing: enqueuing, kindChanges: KindChanges.grouping(changes),
            healthSyncStateUpdate: healthSyncStateUpdate)
    }

    public func splitForSaving() -> [SyncBoxResult] {
        let batches = kindChanges.flatMap { $0.batches(ofAtMost: SyncBoxSaveOrder.batchSize) }
        guard let last = batches.last else { return [self] }
        let first = batches.dropLast().enumerated().map { index, batch in
            SyncBoxResult(
                enqueuing: index == 0 ? enqueuing : [], kindChanges: [batch],
                healthSyncStateUpdate: index == 0 ? healthSyncStateUpdate : nil)
        }
        let isOnly = first.isEmpty
        return first + [
            SyncBoxResult(
                enqueuing: isOnly ? enqueuing : [], resolvedWriteIds: resolvedWriteIds,
                kindChanges: [last], syncState: syncState,
                healthSyncStateUpdate: isOnly ? healthSyncStateUpdate : nil)
        ]
    }
}
