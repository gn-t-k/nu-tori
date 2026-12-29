public import Foundation
public import NuToriAPI

public actor SyncEngine {
    public init(
        store: any SyncBox & RecordCacheReading,
        client: NuToriAPIClient,
        accountId: String,
        device: SyncDevice,
        timeZone: @escaping @Sendable () -> TimeZone,
        now: @escaping @Sendable () -> Date,
        readableKinds: Set<RecordKindName>,
        errorReporting: any ErrorReportingSession,
        weightHealthExport: any WeightHealthExport,
        nutritionHealthExport: any NutritionHealthExport,
        mealPhotos: MealPhotos
    ) {
        self.store = store
        self.client = client
        self.device = device
        self.timeZone = timeZone
        self.now = now
        self.readableKinds = readableKinds
        self.errorReporting = errorReporting
        self.weightHealthExport = weightHealthExport
        self.nutritionHealthExport = nutritionHealthExport
        self.mealPhotos = mealPhotos
        self.userEditWriter = UserEditWriter(
            store: store, accountId: accountId, timeZone: timeZone, now: now,
            errorReporting: errorReporting, mealPhotos: mealPhotos)
    }

    public func apply(_ edit: UserEdit, in timeZone: TimeZone) async throws -> UserEdit.Outcome {
        let written = try await userEditWriter.write(edit, in: timeZone)
        guard case .written = written.outcome else { return .unwritten }
        switch edit.healthExport {
        case .none:
            break
        case .weightRecord:
            guard case .weightSaved(let record) = written else {
                assertionFailure("体重記録を書き出す編集が、体重記録を書いていない: \(edit)")
                break
            }
            exportToHealth([record])
        case .nutrition:
            exportNutritionToHealth()
        }
        return written.outcome
    }

    public func pendingAppearance() async throws -> PendingAppearance {
        PendingAppearance(
            pendingEntries: try await store.pendingEntries(), kinds: store.recordKinds)
    }

    public func sentTextsAwaitingResponse() async throws -> Set<UUID> {
        Timeline.Conversation(
            sentTexts: try await store.sentTexts(), statuses: try await store.sentTextStatuses(),
            replies: [], streams: [:]
        ).sentTextIdsAwaitingResponse(
            undelivered: UndeliveredRecords(
                pendingEntries: try await store.pendingEntries(), kinds: store.recordKinds))
    }

    public func setSendsUsageData(_ sendsUsageData: Bool) async throws {
        try await userEditWriter.setSendsUsageData(sendsUsageData)
    }

    public func usageDataSetting() async throws -> UsageDataSetting {
        UsageDataSetting(
            accountSettings: try await store.accountSettings(),
            hasCompletedInitialPull: try await store.syncState()?.hasCompletedInitialPull ?? false
        )
    }

    public func sync() async throws -> SyncResult {
        var rejectedWrites: [RejectedWrite] = []
        var awaitingPullWriteIds: [UUID] = []
        let stoppedBy: SyncResult.StopReason?
        if let pushStop = try await pushPendingWrites(
            collectingRejectionsIn: &rejectedWrites, awaitingPullIn: &awaitingPullWriteIds)
        {
            stoppedBy = pushStop
        } else {
            stoppedBy = try await pullChanges()
            if stoppedBy == nil, !awaitingPullWriteIds.isEmpty {
                try await errorReporting.reportingCacheSaveFailure {
                    try await store.apply(SyncBoxResult(resolvedWriteIds: awaitingPullWriteIds))
                }
            }
        }
        return SyncResult(
            rejectedWrites: rejectedWrites,
            ending: stoppedBy.map { .stopped($0) } ?? .finished
        )
    }

    public struct UnknownRecordError: Error, Equatable {
        public let recordId: UUID

        public init(recordId: UUID) {
            self.recordId = recordId
        }
    }

    private let store: any SyncBox & RecordCacheReading
    private let client: NuToriAPIClient
    private let device: SyncDevice
    private let timeZone: @Sendable () -> TimeZone
    private let now: @Sendable () -> Date
    private let readableKinds: Set<RecordKindName>
    private let errorReporting: any ErrorReportingSession
    private let weightHealthExport: any WeightHealthExport
    private let nutritionHealthExport: any NutritionHealthExport
    private let mealPhotos: MealPhotos
    private let userEditWriter: UserEditWriter

    private func pushPendingWrites(
        collectingRejectionsIn rejectedWrites: inout [RejectedWrite],
        awaitingPullIn awaitingPullWriteIds: inout [UUID]
    ) async throws -> SyncResult.StopReason? {
        // 1回の要求で送る書き込みの数の上限。正本はサーバーの `maximumWritesPerRequest`
        let maximumWritesPerRequest = 500
        let outgoing = try outgoingWrites(in: try await store.pendingEntries())
        let sending = outgoing.sending
        for batchStart in stride(from: 0, to: sending.count, by: maximumWritesPerRequest) {
            let batchEnd = min(batchStart + maximumWritesPerRequest, sending.count)
            let batch = sending[batchStart..<batchEnd]
            let clientState = await clientState(
                pendingWrites: outgoing.held + sending[batchStart...].map(\.entry))
            let result: NuToriAPIClient.PushSyncWritesResult
            do {
                result = try await client.pushSyncWrites(
                    batch.map(\.write),
                    isFinalBatch: batchEnd == sending.count,
                    clientState: clientState
                )
            } catch is CancellationError {
                throw CancellationError()
            } catch  where error.isAppBuildUnsupported {
                return .appBuildUnsupported
            } catch {
                try Task.checkCancellation()
                await errorReporting.report(error, as: .sync)
                return .unavailable
            }
            switch result {
            case .pushed(let results):
                try await resolve(
                    batch.map(\.entry), with: results, rejectedWrites: &rejectedWrites,
                    awaitingPullWriteIds: &awaitingPullWriteIds)
            case .badRequest:
                return .badRequest
            case .sessionExpired:
                return .sessionExpired
            case .rateLimited:
                return .rateLimited
            }
        }
        return nil
    }

    private func kind(named name: RecordKindName) throws -> any SyncedRecordKind {
        guard let kind = store.recordKinds.first(where: { $0.name == name }) else {
            throw UnknownRecordKindError.notRegistered(name)
        }
        return kind
    }

    private func writes(for entry: PendingEntry) throws -> any RecordKindWrites {
        guard let writes = try kind(named: entry.kind).writes else {
            throw UnknownRecordKindError.serverOnly(entry.kind)
        }
        return writes
    }

    private func outgoingWrites(in pending: [PendingEntry]) throws -> (
        sending: [(entry: PendingEntry, write: SyncWrite)], held: [PendingEntry]
    ) {
        var sending: [(entry: PendingEntry, write: SyncWrite)] = []
        for (index, entry) in pending.enumerated() {
            guard let write = try syncWrite(for: entry) else {
                return (sending, Array(pending[index...]))
            }
            sending.append((entry, write))
        }
        return (sending, [])
    }

    private func syncWrite(for entry: PendingEntry) throws -> SyncWrite? {
        do {
            return try writes(for: entry).syncWrite(for: entry)
        } catch is PendingEntry.InvalidContentError {
            return nil
        }
    }

    private func resolve(
        _ batch: [PendingEntry],
        with results: [SyncWriteResult],
        rejectedWrites: inout [RejectedWrite],
        awaitingPullWriteIds: inout [UUID]
    ) async throws {
        let resultsByWriteId = Dictionary(
            results.map { ($0.writeId, $0) },
            uniquingKeysWith: { first, _ in first }
        )
        var resolvedWriteIds: [UUID] = []
        var currentChanges: [RecordKindName: [SyncChange]] = [:]
        let shown =
            results.contains { if case .rejected = $0.outcome { true } else { false } }
            ? ShownRecords(
                meals: try await store.meals(), dishes: try await store.dishes(),
                ingredients: try await store.ingredients())
            : ShownRecords.none
        for entry in batch {
            guard let result = resultsByWriteId[entry.writeId] else {
                continue
            }
            guard case .rejected(let reason) = result.outcome else {
                if UnsentDishWrite.byDishId(in: [entry]).isEmpty {
                    resolvedWriteIds.append(entry.writeId)
                } else {
                    awaitingPullWriteIds.append(entry.writeId)
                }
                continue
            }
            resolvedWriteIds.append(entry.writeId)
            let rejection = try writes(for: entry).rejection(
                of: entry, reason: reason, current: result.current, shown: shown)
            if let rejected = rejection.rejectedWrite {
                rejectedWrites.append(rejected)
            }
            switch result.current {
            case .value(let change), .deleted(let change):
                currentChanges[entry.kind, default: []].append(change)
            case .absent, nil:
                break
            }
            for change in rejection.removingChanges {
                currentChanges[change.kindName ?? entry.kind, default: []].append(change)
            }
        }
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                SyncBoxResult(
                    resolvedWriteIds: resolvedWriteIds,
                    kindChanges: currentChanges.filter { !$0.value.isEmpty }
                        .sorted { $0.key < $1.key }
                        .map { KindChanges.owned(by: $0.key, in: $0.value) }
                ))
        }
        await discardPhotos(ofDeletedMealsIn: currentChanges[MealSyncing.kindName] ?? [])
    }

    private func discardPhotos(ofDeletedMealsIn changes: [SyncChange]) async {
        for mealId in MealSyncing().current(from: changes).removedMealIds {
            await mealPhotos.discardPhotos(ofMeal: mealId)
        }
    }

    private func pullChanges() async throws -> SyncResult.StopReason? {
        do {
            let stoppedBy = try await pullPages()
            await store.showHeld()
            return stoppedBy
        } catch {
            await store.showHeld()
            throw error
        }
    }

    private func pullPages() async throws -> SyncResult.StopReason? {
        var state = try await syncStateReadingCurrentKinds()
        while true {
            let clientState = await clientState(pendingWrites: try await store.pendingEntries())
            let result: NuToriAPIClient.PullSyncChangesResult
            do {
                result = try await client.pullSyncChanges(
                    afterSequence: state.afterSequence,
                    clientState: clientState
                )
            } catch is CancellationError {
                throw CancellationError()
            } catch  where error.isAppBuildUnsupported {
                return .appBuildUnsupported
            } catch {
                try Task.checkCancellation()
                await errorReporting.report(error, as: .sync)
                return .unavailable
            }
            switch result {
            case .pulled(let page):
                let kinds = store.recordKinds
                let ownedChanges = kinds.map { kind in
                    KindChanges.owned(by: kind.name, in: page.changes)
                }.filter { !$0.changes.isEmpty }
                let revised = try await revisedManualRecords(
                    in: WeightRecordSyncing().current(from: page.changes).records)
                state = SyncState(
                    afterSequence: page.nextAfterSequence,
                    hasCompletedInitialPull: state.hasCompletedInitialPull || !page.hasMore,
                    readableKinds: readableKinds,
                    startedOn: page.startedOn
                )
                try await errorReporting.reportingCacheSaveFailure {
                    try await store.apply(
                        SyncBoxResult(kindChanges: ownedChanges, syncState: state),
                        showingOnly: Self.kindsShownBeforePullEnds(in: page.changes))
                }
                await discardPhotos(ofDeletedMealsIn: page.changes)
                exportToHealth(revised)
                if !page.hasMore {
                    exportNutritionToHealth()
                    return nil
                }
            case .badRequest:
                return .badRequest
            case .sessionExpired:
                return .sessionExpired
            case .rateLimited:
                return .rateLimited
            }
        }
    }

    private static func kindsShownBeforePullEnds(in changes: [SyncChange]) -> Set<RecordKindName> {
        MealSyncing().current(from: changes).removedMealIds.isEmpty ? [.notice] : [.notice, .meal]
    }

    private func syncStateReadingCurrentKinds() async throws -> SyncState {
        guard let saved = try await store.syncState() else {
            return SyncState(
                afterSequence: 0,
                hasCompletedInitialPull: false,
                readableKinds: readableKinds,
                startedOn: nil
            )
        }
        if readableKinds.isSubset(of: saved.readableKinds),
            saved.readingVersion >= SyncState.currentReadingVersion
        {
            return saved
        }
        let restarted = SyncState(
            afterSequence: 0,
            hasCompletedInitialPull: saved.hasCompletedInitialPull,
            readableKinds: readableKinds,
            startedOn: saved.startedOn
        )
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(SyncBoxResult(syncState: restarted))
        }
        return restarted
    }

    private func revisedManualRecords(in incoming: [WeightRecord]) async throws -> [WeightRecord] {
        var revised: [WeightRecord] = []
        for record in incoming {
            switch record.inputSource {
            case .imported:
                continue
            case .manual:
                guard let cached = try await store.weightRecord(id: record.id),
                    record.version > cached.version
                else { continue }
                revised.append(record)
            }
        }
        return revised
    }

    // ヘルスケアは写しで、返事をしないことがあるので、書き出しの終わりを待たずに書き込みと同期を終える
    private func exportToHealth(_ records: [WeightRecord]) {
        guard !records.isEmpty else { return }
        Task { [weightHealthExport] in
            for record in records {
                try? await weightHealthExport.exportWeightRecord(record)
            }
        }
    }

    private func exportNutritionToHealth() {
        Task { [nutritionHealthExport] in try? await nutritionHealthExport.exportNutrition() }
    }

    private func clientState(pendingWrites: [PendingEntry]) async -> SyncClientState {
        let pendingPhotoCount = await mealPhotos.pendingUploadCount()
        let currentTime = now()
        return SyncClientState(
            deviceId: device.deviceId,
            timeZone: timeZone(),
            appVersion: device.appVersion,
            osVersion: device.osVersion,
            pendingWriteCount: pendingWrites.count,
            oldestPendingWriteAge: pendingWrites.map(\.enqueuedAt).min().map {
                .seconds(max(0, currentTime.timeIntervalSince($0)))
            },
            pendingPhotoCount: pendingPhotoCount
        )
    }
}
