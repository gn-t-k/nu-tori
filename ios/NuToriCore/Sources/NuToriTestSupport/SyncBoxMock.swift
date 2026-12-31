public import Foundation
import NuToriAPI
public import NuToriCore
import Synchronization

public final class SyncBoxMock<Cache: Sendable>: SyncBox {
    public enum Save: Sendable, Equatable {
        case pending(added: Int, removed: Int)
        case pendingCleared(count: Int)
        case cache(changes: Int, afterSequence: Int?)
        case cacheCleared
    }

    public enum Show: Sendable, Equatable {
        case only(Set<RecordKindName>)
        case held
    }

    public let cache: Cache
    public let recordKinds: [any SyncedRecordKind]

    public init(
        kinds: RecordKindRegistry<Cache>,
        cache: Cache,
        pendingEntries: [PendingEntry] = [],
        state: SyncState? = nil,
        healthState: HealthSyncState = .initial,
        failure: (any Error)? = nil,
        writeFailure: (any Error)? = nil,
        cacheFailure: (any Error)? = nil
    ) {
        self.kinds = kinds
        self.cache = cache
        self.recordKinds = kinds.synced
        self.failure = failure
        self.writeFailure = writeFailure
        self.cacheFailure = cacheFailure
        self.storage = Mutex(
            Storage(entries: pendingEntries, state: state, healthState: healthState))
    }

    public var saves: [Save] { storage.withLock { $0.saves } }
    public var shows: [Show] { storage.withLock { $0.shows } }
    public var state: SyncState? { storage.withLock { $0.state } }
    public var entries: [PendingEntry] { storage.withLock { $0.entries } }
    public var enqueuedEntries: [PendingEntry] { storage.withLock { $0.enqueuedEntries } }
    public var appliedKindChanges: [KindChanges] { storage.withLock { $0.appliedKindChanges } }
    public var appliedSyncStates: [SyncState] { storage.withLock { $0.appliedSyncStates } }
    public var eraseAllCount: Int { storage.withLock { $0.eraseAllCount } }
    public var healthState: HealthSyncState { storage.withLock { $0.healthState } }
    public var healthDishWrites: [UUID: Int] { storage.withLock { $0.healthDishWrites } }

    public func pendingEntries() async throws -> [PendingEntry] {
        try failIfNeeded()
        return storage.withLock { storage in
            storage.entries.enumerated().sorted {
                ($0.element.enqueuedAt, $0.offset) < ($1.element.enqueuedAt, $1.offset)
            }.map(\.element)
        }
    }

    public func syncState() async throws -> SyncState? {
        try failIfNeeded()
        return state
    }

    public func apply(_ result: SyncBoxResult) async throws {
        try failIfNeeded()
        try failWriteIfNeeded()
        try storage.withLock { storage in
            if let syncState = result.syncState {
                storage.appliedSyncStates.append(syncState)
            }
            storage.appliedKindChanges.append(
                contentsOf: result.kindChanges.prefix { kinds.kind(named: $0.kind) != nil })
            try SyncBoxSaveOrder.apply(
                result, kinds: kinds, cache: cache,
                pendingEntries: { storage.entries },
                savePending: { enqueuing, healthSyncStateUpdate in
                    storage.entries.append(contentsOf: enqueuing)
                    storage.enqueuedEntries.append(contentsOf: enqueuing)
                    if let healthSyncStateUpdate {
                        storage.healthState = healthSyncStateUpdate.applied(to: storage.healthState)
                    }
                    storage.saves.append(.pending(added: enqueuing.count, removed: 0))
                },
                saveCache: { changeCount, syncState in
                    if let cacheFailure { throw cacheFailure }
                    if let syncState {
                        storage.state = syncState
                    }
                    storage.saves.append(
                        .cache(changes: changeCount, afterSequence: syncState?.afterSequence))
                },
                removePending: { writeIds in
                    storage.entries.removeAll { writeIds.contains($0.writeId) }
                    storage.saves.append(.pending(added: 0, removed: writeIds.count))
                })
        }
    }

    public func apply(
        _ result: SyncBoxResult, showingOnly kinds: Set<RecordKindName>
    ) async throws {
        try await apply(result)
        storage.withLock { $0.shows.append(.only(kinds)) }
    }

    public func showHeld() async {
        storage.withLock { $0.shows.append(.held) }
    }

    public func eraseAll() async throws {
        try failIfNeeded()
        try failWriteIfNeeded()
        try storage.withLock { storage in
            storage.saves.append(.pendingCleared(count: storage.entries.count))
            storage.entries = []
            storage.healthState = .initial
            storage.healthDishWrites = [:]
            for kind in kinds.kinds {
                try kind.erase(cache)
            }
            storage.state = nil
            storage.saves.append(.cacheCleared)
            storage.eraseAllCount += 1
        }
    }

    func failIfNeeded() throws {
        if let failure { throw failure }
    }

    func failWriteIfNeeded() throws {
        if let writeFailure { throw writeFailure }
    }

    func withStorage(_ body: (inout Storage) -> Void) {
        storage.withLock { body(&$0) }
    }

    struct Storage: Sendable {
        var entries: [PendingEntry]
        var enqueuedEntries: [PendingEntry] = []
        var state: SyncState?
        var healthState: HealthSyncState
        var saves: [Save] = []
        var shows: [Show] = []
        var appliedKindChanges: [KindChanges] = []
        var appliedSyncStates: [SyncState] = []
        var healthDishWrites: [UUID: Int] = [:]
        var eraseAllCount = 0
    }

    private let kinds: RecordKindRegistry<Cache>
    private let failure: (any Error)?
    private let writeFailure: (any Error)?
    private let cacheFailure: (any Error)?
    private let storage: Mutex<Storage>
}

extension SyncBoxMock: RecordCacheReading {
    public func read<Syncing: CacheApplying, Value: Sendable>(
        _ kind: Syncing.Type,
        _ body: @Sendable (Syncing.Cache) throws -> Value
    ) async throws -> Value {
        try failIfNeeded()
        return try body(try kinds.port(kind, in: cache))
    }
}

extension SyncBoxMock: HealthDishWriteStoring where Cache == RecordCacheMock {
    public func dishVersionsWrittenToHealth() async throws -> [UUID: Int] {
        try failIfNeeded()
        return healthDishWrites
    }

    public func markDishWrittenToHealth(dishId: UUID, version: Int) async throws {
        try failIfNeeded()
        try failWriteIfNeeded()
        withStorage { $0.healthDishWrites[dishId] = version }
    }

    public func unmarkDishWrittenToHealth(dishId: UUID) async throws {
        try failIfNeeded()
        try failWriteIfNeeded()
        withStorage { $0.healthDishWrites[dishId] = nil }
    }
}

extension SyncBoxMock: HealthSyncStoring where Cache == RecordCacheMock {
    public func healthSyncState() async throws -> HealthSyncState {
        try failIfNeeded()
        return healthState
    }
}
