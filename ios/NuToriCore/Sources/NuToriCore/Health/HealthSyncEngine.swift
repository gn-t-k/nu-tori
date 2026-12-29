public import Foundation

public actor HealthSyncEngine {
    public init(
        healthStore: any HealthStore,
        store: any SyncBox & RecordCacheReading & HealthSyncStoring & HealthDishWriteStoring,
        ownBundleId: String,
        timeZone: @escaping @Sendable () -> TimeZone,
        now: @escaping @Sendable () -> Date,
        errorReporting: any ErrorReportingSession
    ) {
        self.healthStore = healthStore
        self.store = store
        self.ownBundleId = ownBundleId
        self.timeZone = timeZone
        self.now = now
        self.errorReporting = errorReporting
    }

    public func requestAuthorizationOnFirstWeightEntry() async throws {
        try await requestAuthorizationIfNotYetRequested()
    }

    public func requestAuthorizationAfterInitialPull() async throws {
        guard try await store.syncState()?.hasCompletedInitialPull == true,
            try await !store.weightRecords().isEmpty
        else {
            return
        }
        try await requestAuthorizationIfNotYetRequested()
    }

    @discardableResult
    public func importChanges() async throws -> Bool {
        guard try await store.syncState()?.hasCompletedInitialPull == true else {
            return false
        }
        let state = try await store.healthSyncState()
        let readBoundary = try await reporting(.healthRead) {
            try await healthStore.earliestAuthorizedSampleDate()
        }
        let changes = try await reporting(.healthRead) {
            try await healthStore.readWeightChanges(
                after: state.anchor,
                notBefore: readBoundary
            )
        }
        var cachedRecords: [UUID: WeightRecord] = [:]
        for recordId in HealthImportPlan.affectedRecordIds(in: changes) {
            cachedRecords[recordId] = try await store.weightRecord(id: recordId)
        }
        let plan = HealthImportPlan(
            changes: changes,
            ownBundleId: ownBundleId,
            deviceTimeZone: timeZone(),
            readBoundary: readBoundary,
            cachedRecords: cachedRecords
        )
        guard try await store.syncState()?.hasCompletedInitialPull == true else {
            return false
        }
        try await writingCache {
            try await store.apply(
                WeightRecordSyncing().importing(
                    plan.newRecords,
                    sourceDeletedRecordIds: plan.deletedRecordIds,
                    now: now,
                    anchor: changes.anchor
                )
            )
        }
        return !plan.newRecords.isEmpty || !plan.deletedRecordIds.isEmpty
    }

    public func hasReadChanges() async -> Bool {
        (try? await store.healthSyncState())?.anchor != nil
    }

    public func exportWeightRecord(_ record: WeightRecord) async throws {
        guard record.isManual else { return }
        guard try await healthStore.isWeightWriteAuthorized() else {
            try await unmarkCachedManualRecordsAsWritten()
            return
        }
        try await reporting(.healthWrite) {
            try await healthStore.writeWeight(HealthWeightWrite(record))
        }
    }

    public func exportCachedManualRecordsOnNewWriteAuthorization() async throws {
        guard try await store.syncState()?.hasCompletedInitialPull == true,
            try await !store.healthSyncState().hasWrittenCachedManualRecords,
            try await healthStore.isWeightWriteAuthorized()
        else {
            return
        }
        for record in try await store.weightRecords() where record.isManual {
            try await reporting(.healthWrite) {
                try await healthStore.writeWeight(HealthWeightWrite(record))
            }
        }
        try await writingCache {
            try await store.apply(
                SyncBoxResult(healthSyncStateUpdate: .hasWrittenCachedManualRecords(true)))
        }
    }

    public func requestNutritionAuthorizationAfterMealRecorded() async throws {
        guard try await healthStore.nutritionAuthorizationRequestStatus() == .notYetRequested
        else {
            return
        }
        try await healthStore.requestNutritionAuthorization()
        try await exportNutrition()
    }

    public func exportNutrition() async throws {
        try await nutritionExport.startAfterCurrent { try await self.writeNutritionChanges() }
    }

    private let healthStore: any HealthStore
    private let store: any SyncBox & RecordCacheReading & HealthSyncStoring & HealthDishWriteStoring
    private let ownBundleId: String
    private let timeZone: @Sendable () -> TimeZone
    private let now: @Sendable () -> Date
    private let errorReporting: any ErrorReportingSession
    private let nutritionExport = SharedRun<Void>()

    private func writeNutritionChanges() async throws {
        let authorized = try await healthStore.writeAuthorizedNutrients()
        guard !authorized.isEmpty else { return }
        let changes = try await HealthDishChanges(store: store)
        var firstFailure: (any Error)?
        for dishId in changes.writtenDishIdsToDelete {
            do {
                try await healthStore.deleteNutrition(syncId: dishId)
            } catch is CancellationError {
                throw CancellationError()
            } catch {
                firstFailure = firstFailure ?? error
                continue
            }
            try await writingCache { try await store.unmarkDishWrittenToHealth(dishId: dishId) }
        }
        for toWrite in changes.dishesToWrite {
            let contents = toWrite.contents
            guard
                let write = HealthNutritionWrite(
                    dish: contents, of: toWrite.meal, authorized: authorized)
            else {
                continue
            }
            do {
                try await healthStore.writeNutrition(write)
            } catch is CancellationError {
                throw CancellationError()
            } catch {
                firstFailure = firstFailure ?? error
                continue
            }
            try await writingCache {
                try await store.markDishWrittenToHealth(
                    dishId: contents.dish.id, version: contents.dish.version)
            }
        }
        if let firstFailure {
            await errorReporting.report(firstFailure, as: .healthNutritionWrite)
            throw firstFailure
        }
    }

    private func writingCache<T: Sendable>(_ work: () async throws -> T) async throws -> T {
        do {
            return try await work()
        } catch is CancellationError {
            throw CancellationError()
        } catch {
            await errorReporting.report(error, as: .cacheSave)
            throw error
        }
    }

    private func reporting<T: Sendable>(
        _ area: HandledFailure,
        _ body: () async throws -> T
    ) async throws -> T {
        do {
            return try await body()
        } catch {
            await errorReporting.report(error, as: area)
            throw error
        }
    }

    private func unmarkCachedManualRecordsAsWritten() async throws {
        guard try await store.healthSyncState().hasWrittenCachedManualRecords else { return }
        try await writingCache {
            try await store.apply(
                SyncBoxResult(healthSyncStateUpdate: .hasWrittenCachedManualRecords(false)))
        }
    }

    private func requestAuthorizationIfNotYetRequested() async throws {
        guard try await healthStore.authorizationRequestStatus() == .notYetRequested else {
            return
        }
        try await healthStore.requestAuthorization()
    }
}

extension WeightRecord {
    fileprivate var isManual: Bool {
        switch inputSource {
        case .manual: true
        case .imported: false
        }
    }
}

extension HealthSyncEngine: WeightHealthExport {}

extension HealthSyncEngine: NutritionHealthExport {}

extension HealthWeightWrite {
    fileprivate init(_ record: WeightRecord) {
        self.init(
            syncId: record.id,
            syncVersion: record.version,
            kilograms: record.kilograms,
            instant: record.instant,
            timeZone: record.timeZone
        )
    }
}
