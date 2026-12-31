import Foundation
import NuToriAPI
import NuToriCore
import SwiftData
import Synchronization

// 保存はメインのコンテキストでだけ行う。バックグラウンドの ModelActor で保存すると、iOS 26 では `@Query` がデッドロックすることがある。
nonisolated final class SwiftDataSyncStore: SyncBox, RecordCacheReading, HealthSyncStoring,
    HealthDishWriteStoring, HealthAnchorStore, @unchecked Sendable
{
    let container: ModelContainer
    let timelineCache = TimelineCache()

    struct NotOpened: Error {
        let cause: any Error
    }

    var recordKinds: [any SyncedRecordKind] {
        kinds.synced
    }

    @MainActor init(
        inMemory: Bool,
        kinds: RecordKindRegistry<ModelContext> = AppRecordKinds.registry
    ) throws {
        self.kinds = kinds
        if inMemory {
            container = try Self.memoryContainer(CacheStoreSchema.schema, plan: nil)
            pendingContainer = try Self.memoryContainer(
                Schema(versionedSchema: PendingStoreSchemaV2.self),
                plan: PendingStoreMigrationPlan.self)
            recoveries = Mutex([])
            archivingStores = []
        } else {
            let opened = try Self.openOnDisk(in: .applicationSupportDirectory)
            container = opened.cache
            pendingContainer = opened.pending
            recoveries = Mutex(opened.recoveries)
            archivingStores = opened.archivingStores
        }
    }

    @MainActor init(
        directory: URL,
        kinds: RecordKindRegistry<ModelContext> = AppRecordKinds.registry
    ) throws {
        self.kinds = kinds
        let opened = try Self.openOnDisk(in: directory)
        container = opened.cache
        pendingContainer = opened.pending
        recoveries = Mutex(opened.recoveries)
        archivingStores = opened.archivingStores
    }

    func takeRecoveries() -> [HandledFailure] {
        recoveries.withLock { failures in
            defer { failures = [] }
            return failures
        }
    }

    func read<Syncing: CacheApplying, Value: Sendable>(
        _ kind: Syncing.Type,
        _ body: @Sendable (Syncing.Cache) throws -> Value
    ) async throws -> Value {
        let kinds = kinds
        return try await reading(in: container) { cache in
            try body(try kinds.port(Syncing.self, in: cache))
        }
    }

    func dishVersionsWrittenToHealth() async throws -> [UUID: Int] {
        try await reading(in: container) { cache in
            let rows = try cache.fetch(FetchDescriptor<CachedHealthDishWrite>())
            return Dictionary(
                rows.map { ($0.dishId, $0.version) }, uniquingKeysWith: { first, _ in first })
        }
    }

    func markDishWrittenToHealth(dishId: UUID, version: Int) async throws {
        try await onMain { stores in
            try CachedHealthDishWrite.mark(dishId: dishId, version: version, in: stores.cache)
            try stores.cache.save()
        }
    }

    func unmarkDishWrittenToHealth(dishId: UUID) async throws {
        try await onMain { stores in
            try CachedHealthDishWrite.unmark(dishId: dishId, in: stores.cache)
            try stores.cache.save()
        }
    }

    func pendingEntries() async throws -> [PendingEntry] {
        try await reading(in: pendingContainer) { pending in
            try Self.pendingEntries(in: pending)
        }
    }

    private static func pendingEntries(in context: ModelContext) throws -> [PendingEntry] {
        let descriptor = FetchDescriptor<PendingWriteRow>(
            sortBy: [SortDescriptor(\.enqueuedAt)])
        return try context.fetch(descriptor).compactMap(\.entry)
    }

    func apply(_ result: SyncBoxResult) async throws {
        try await save(result)
        guard result.syncState != nil || !result.kindChanges.isEmpty else { return }
        await timelineCache.refresh(Set(result.kindChanges.map(\.kind)), from: self)
    }

    func apply(_ result: SyncBoxResult, showingOnly kinds: Set<RecordKindName>) async throws {
        let changed = Set(result.kindChanges.map(\.kind))
        await timelineCache.hold(changed.subtracting(kinds))
        try await savePage(result)
        let shown = changed.intersection(kinds)
        guard !shown.isEmpty else { return }
        await timelineCache.refresh(shown, from: self)
    }

    func showHeld() async {
        await timelineCache.refreshHeld(from: self)
    }

    func syncState() async throws -> SyncState? {
        try await reading(in: container) { cache in
            try Self.cachedSyncState(in: cache)?.syncState()
        }
    }

    func healthSyncState() async throws -> HealthSyncState {
        try await reading(in: pendingContainer) { pending in
            try Self.healthSyncStateRow(in: pending)?.healthSyncState() ?? .initial
        }
    }

    func eraseAll() async throws {
        let kinds = kinds
        try await onMain { stores in
            try stores.pending.delete(model: PendingWriteRow.self)
            try stores.pending.delete(model: HealthSyncStateRow.self)
            try stores.pending.save()
            try stores.cache.deleteAll(CachedSyncState.self)
            try stores.cache.deleteAll(CachedHealthDishWrite.self)
            for kind in kinds.kinds {
                try kind.erase(stores.cache)
            }
            try stores.cache.save()
        }
        await timelineCache.refresh(kinds.names, from: self)
        for store in archivingStores {
            try StoreFiles.removeArchives(of: store)
        }
    }

    func deleteAll() async throws {
        try await onMain { stores in
            try stores.pending.delete(model: HealthSyncStateRow.self)
            try stores.pending.save()
        }
    }

    #if DEBUG
        @MainActor func prepareForUITest(_ results: [SyncBoxResult]) throws {
            let stores = contexts()
            for result in results {
                try Self.apply(result, kinds: kinds, to: stores)
            }
        }
    #endif

    private struct Contexts {
        let cache: ModelContext
        let pending: ModelContext
    }

    private let pendingContainer: ModelContainer
    private let kinds: RecordKindRegistry<ModelContext>
    private let recoveries: Mutex<[HandledFailure]>
    private let archivingStores: [URL]
    private let pageSaveGate = PageSaveGate()

    private func save(_ result: SyncBoxResult) async throws {
        let kinds = kinds
        try await onMain { stores in
            try Self.apply(result, kinds: kinds, to: stores)
        }
    }

    private func savePage(_ page: SyncBoxResult) async throws {
        try await pageSaveGate.savingPage {
            for part in page.splitForSaving() {
                try await MainActor.run {
                    try Self.apply(part, kinds: self.kinds, to: self.contexts())
                }
            }
        }
    }

    private func onMain<T: Sendable>(_ body: @MainActor (Contexts) throws -> T) async throws -> T {
        try await pageSaveGate.accessing {
            try await MainActor.run {
                try body(self.contexts())
            }
        }
    }

    // `@ModelActor` は使わない。ModelActor に仕事を積みながら裏で保存すると、iOS 26 では `@Query` がデッドロックすることがある。
    @concurrent private func reading<T: Sendable>(
        in store: ModelContainer,
        _ body: @Sendable (ModelContext) throws -> T
    ) async throws -> T {
        try await pageSaveGate.accessing {
            try body(ModelContext(store))
        }
    }

    @MainActor private func contexts() -> Contexts {
        // 呼び出しのあいだに自動で保存すると、1つの操作が別の保存に分かれる
        let cache = container.mainContext
        cache.autosaveEnabled = false
        let pending = pendingContainer.mainContext
        pending.autosaveEnabled = false
        return Contexts(cache: cache, pending: pending)
    }

    @MainActor private static func apply(
        _ result: SyncBoxResult,
        kinds: RecordKindRegistry<ModelContext>,
        to stores: Contexts
    ) throws {
        try SyncBoxSaveOrder.apply(
            result, kinds: kinds, cache: stores.cache,
            pendingEntries: { try pendingEntries(in: stores.pending) },
            savePending: { enqueuing, healthSyncStateUpdate in
                for entry in enqueuing {
                    stores.pending.insert(PendingWriteRow(entry: entry))
                }
                if let healthSyncStateUpdate {
                    try write(healthSyncStateUpdate, in: stores.pending)
                }
                try stores.pending.save()
            },
            saveCache: { _, syncState in
                if let syncState {
                    try write(syncState, in: stores.cache)
                }
                try stores.cache.save()
            },
            removePending: { writeIds in
                for row in try stores.pending.fetch(FetchDescriptor<PendingWriteRow>())
                where writeIds.contains(row.writeId) {
                    stores.pending.delete(row)
                }
                try stores.pending.save()
            })
    }

    private static func cachedSyncState(in context: ModelContext) throws
        -> CachedSyncState?
    {
        let key = CachedSyncState.onlyKey
        var descriptor = FetchDescriptor<CachedSyncState>(
            predicate: #Predicate { $0.singletonKey == key })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    @MainActor private static func write(_ state: SyncState, in context: ModelContext) throws {
        if let existing = try cachedSyncState(in: context) {
            existing.apply(state)
        } else {
            context.insert(CachedSyncState(state))
        }
    }

    private static func healthSyncStateRow(in context: ModelContext) throws
        -> HealthSyncStateRow?
    {
        let key = HealthSyncStateRow.onlyKey
        var descriptor = FetchDescriptor<HealthSyncStateRow>(
            predicate: #Predicate { $0.singletonKey == key })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    @MainActor private static func write(
        _ update: HealthSyncStateUpdate, in context: ModelContext
    ) throws {
        if let existing = try healthSyncStateRow(in: context) {
            existing.apply(update)
        } else {
            context.insert(HealthSyncStateRow(update.applied(to: .initial)))
        }
    }

    private static func memoryContainer(
        _ schema: Schema,
        plan: (any SchemaMigrationPlan.Type)?
    ) throws -> ModelContainer {
        try ModelContainer(
            for: schema,
            migrationPlan: plan,
            configurations: ModelConfiguration(
                schema: schema,
                isStoredInMemoryOnly: true,
                cloudKitDatabase: .none
            )
        )
    }

    private struct Opened {
        let cache: ModelContainer
        let pending: ModelContainer
        let recoveries: [HandledFailure]
        let archivingStores: [URL]
    }

    @MainActor private static func openOnDisk(in directory: URL) throws -> Opened {
        var recoveries: [HandledFailure] = []
        let pendingURL = try storeURL(named: "PendingStore", in: directory)
        let pending = try openPending(at: pendingURL)
        if pending.archived {
            recoveries.append(.storeRecovery)
        }
        if try PendingStoreMigrationPlan.dropUnreadableRows(in: pending.container.mainContext) {
            recoveries.append(.storeRecovery)
        }
        let legacyURL = LegacyRecordStore.url(in: directory)
        let outcome = try LegacyRecordStore.carryOver(
            from: legacyURL, into: pending.container.mainContext)
        switch outcome {
        case .absent, .carriedOver(droppedUnreadable: false):
            break
        case .discarded, .carriedOver(droppedUnreadable: true):
            recoveries.append(.storeRecovery)
        }
        let cache = try openCache(in: directory)
        return Opened(
            cache: cache, pending: pending.container, recoveries: recoveries,
            archivingStores: [pendingURL, legacyURL])
    }

    private static func openPending(at url: URL) throws -> (
        container: ModelContainer, archived: Bool
    ) {
        try StoreFiles.openArchivingUnmigratable(
            schema: Schema(versionedSchema: PendingStoreSchemaV2.self),
            plan: PendingStoreMigrationPlan.self,
            name: "PendingStore",
            at: url
        )
    }

    private static func openCache(in directory: URL) throws -> ModelContainer {
        let name = "CacheStore"
        let url = try storeURL(named: name, in: directory)
        do {
            return try StoreFiles.container(
                schema: CacheStoreSchema.schema, plan: nil, name: name, at: url)
        } catch {
            do {
                try StoreFiles.remove(at: url)
                return try StoreFiles.container(
                    schema: CacheStoreSchema.schema, plan: nil, name: name, at: url)
            } catch {
                throw NotOpened(cause: error)
            }
        }
    }

    private static func storeURL(named name: String, in directory: URL) throws -> URL {
        let folder = directory.appending(path: name, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder.appending(path: "\(name).store")
    }
}
