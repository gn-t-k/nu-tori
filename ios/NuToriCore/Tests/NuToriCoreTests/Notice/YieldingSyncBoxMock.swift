import Foundation
import NuToriCore
import NuToriTestSupport

// 本物の箱は MainActor にあり、読むたびに呼び出し側の actor を離れて割り込まれるので、読む前に譲ってそれを再現する
final class YieldingSyncBoxMock: SyncBox, RecordCacheReading {
    let box: SyncBoxMock<RecordCacheMock>

    var recordKinds: [any SyncedRecordKind] { box.recordKinds }

    init(
        _ box: SyncBoxMock<RecordCacheMock>,
        beforeReadingState: @escaping @Sendable () async throws -> Void = {}
    ) {
        self.box = box
        self.beforeReadingState = beforeReadingState
    }

    func pendingEntries() async throws -> [PendingEntry] {
        await Task.yield()
        return try await box.pendingEntries()
    }

    func syncState() async throws -> SyncState? {
        await Task.yield()
        try await beforeReadingState()
        return try await box.syncState()
    }

    func apply(_ result: SyncBoxResult) async throws {
        try await box.apply(result)
    }

    func apply(_ result: SyncBoxResult, showingOnly kinds: Set<RecordKindName>) async throws {
        try await box.apply(result, showingOnly: kinds)
    }

    func showHeld() async {
        await box.showHeld()
    }

    func eraseAll() async throws {
        try await box.eraseAll()
    }

    func read<Syncing: CacheApplying, Value: Sendable>(
        _ kind: Syncing.Type,
        _ body: @Sendable (Syncing.Cache) throws -> Value
    ) async throws -> Value {
        await Task.yield()
        return try await box.read(kind, body)
    }

    private let beforeReadingState: @Sendable () async throws -> Void
}
