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

    public func sync(
        beforeAwaitedHistory: @Sendable () async -> Void = {}
    ) async throws -> SyncResult {
        var rejectedWrites: [RejectedWrite] = []
        while true {
            switch try await syncRound(
                beforeAwaitedHistory: beforeAwaitedHistory, collectingRejectionsIn: &rejectedWrites)
            {
            case .ended(let ending):
                return SyncResult(rejectedWrites: rejectedWrites, ending: ending)
            case .interruptedByNewWrites:
                continue
            }
        }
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

    private func carryPhotos(in changes: [SyncChange]) async {
        let meals = MealSyncing().current(from: changes)
        for sentText in SentTextSyncing().current(from: changes).sentTexts {
            for mealId in meals.removedMealIds {
                await mealPhotos.carry(sentText.photoIds, from: mealId, to: sentText.id)
            }
        }
        for meal in meals.meals {
            if let sentTextId = meal.sentTextId {
                await mealPhotos.carry(meal.photoIds, from: sentTextId, to: meal.id)
            }
        }
    }

    private enum Round {
        case ended(SyncResult.Ending)
        case interruptedByNewWrites
    }

    private func syncRound(
        beforeAwaitedHistory: @Sendable () async -> Void,
        collectingRejectionsIn rejectedWrites: inout [RejectedWrite]
    ) async throws -> Round {
        var awaitingPullWriteIds: [UUID] = []
        let writeIdsAtStart = Set(try await store.pendingEntries().map(\.writeId))
        if let stop = try await pushPendingWrites(
            collectingRejectionsIn: &rejectedWrites, awaitingPullIn: &awaitingPullWriteIds)
        {
            return .ended(.stopped(stop))
        }
        if let stop = try await pullHistoryNeededOnEveryDay() {
            return .ended(.stopped(stop))
        }
        if let stop = try await pullChanges() {
            return .ended(.stopped(stop))
        }
        if !awaitingPullWriteIds.isEmpty {
            try await errorReporting.reportingCacheSaveFailure {
                try await store.apply(SyncBoxResult(resolvedWriteIds: awaitingPullWriteIds))
            }
        }
        if try await store.syncState()?.awaitedHistory != nil {
            await beforeAwaitedHistory()
        }
        if let interruption = try await pullAwaitedHistory(
            interruptedByWritesNotIn: writeIdsAtStart)
        {
            return interruption
        }
        if try await store.syncState()?.hasCompletedInitialPull == false,
            let stop = try await pullChanges()
        {
            return .ended(.stopped(stop))
        }
        return .ended(.finished)
    }

    private func pullChanges() async throws -> SyncResult.StopReason? {
        try await showingHeldAtEnd {
            var state = try await syncStateReadingCurrentKinds()
            while true {
                let clientState = await clientState(pendingWrites: try await store.pendingEntries())
                let afterSequence = state.afterSequence
                let pull = try await pulling {
                    try await client.pullSyncChanges(
                        afterSequence: afterSequence, clientState: clientState)
                }
                switch pull {
                case .answered(.pulled(let page)):
                    state = state.pulled(page)
                    try await apply(
                        page.changes, movingTo: state,
                        showingOnly: Self.kindsShownBeforePullEnds(in: page.changes))
                    if !page.hasMore {
                        exportNutritionToHealth()
                        return nil
                    }
                case .answered(.badRequest):
                    return .badRequest
                case .answered(.sessionExpired):
                    return .sessionExpired
                case .answered(.rateLimited):
                    return .rateLimited
                case .stopped(let reason):
                    return reason
                }
            }
        }
    }

    private func pullHistoryNeededOnEveryDay() async throws -> SyncResult.StopReason? {
        var state = try await syncStateReadingCurrentKinds()
        guard state.awaitsKindsNeededOnEveryDay else { return nil }
        return try await showingHeldAtEnd {
            while state.awaitsKindsNeededOnEveryDay {
                if let stop = try await pullHistoryPage(advancing: &state) {
                    return stop
                }
            }
            return nil
        }
    }

    private func pullAwaitedHistory(
        interruptedByWritesNotIn writeIdsAtStart: Set<UUID>
    ) async throws -> Round? {
        guard var state = try await store.syncState(), state.awaitedHistory != nil else {
            return nil
        }
        return try await showingHeldAtEnd {
            var recentPageCount = 0
            while state.awaitedHistory != nil {
                if let stop = try await pullHistoryPage(advancing: &state) {
                    return .ended(.stopped(stop))
                }
                if !state.hasCompletedInitialPull, state.completeFrom != nil {
                    recentPageCount += 1
                    if Self.isDoublingCount(recentPageCount) {
                        await store.showHeld()
                    }
                }
                if try await store.pendingEntries().contains(where: {
                    !writeIdsAtStart.contains($0.writeId)
                }) {
                    return .interruptedByNewWrites
                }
            }
            exportNutritionToHealth()
            return nil
        }
    }

    private func pullHistoryPage(
        advancing state: inout SyncState
    ) async throws -> SyncResult.StopReason? {
        let kinds = state.nextHistoryKinds.sorted().map(\.serverName)
        let beforeSequence = state.awaitedHistory?.beforeSequence
        let pull = try await pulling {
            try await client.pullSyncHistory(
                kinds: kinds, beforeSequence: beforeSequence, timeZone: timeZone())
        }
        switch pull {
        case .answered(.pulled(let page)):
            state = state.pulled(page)
            try await apply(page.changes, movingTo: state, showingOnly: [])
            return nil
        case .answered(.badRequest):
            return .badRequest
        case .answered(.sessionExpired):
            return .sessionExpired
        case .answered(.rateLimited):
            return .rateLimited
        case .stopped(let reason):
            return reason
        }
    }

    private static func isDoublingCount(_ count: Int) -> Bool {
        count.nonzeroBitCount == 1
    }

    private func showingHeldAtEnd<Interruption>(
        _ pull: () async throws -> Interruption?
    ) async throws -> Interruption? {
        do {
            let stoppedBy = try await pull()
            await store.showHeld()
            return stoppedBy
        } catch {
            await store.showHeld()
            throw error
        }
    }

    private enum Pull<Answer> {
        case answered(Answer)
        case stopped(SyncResult.StopReason)
    }

    private func pulling<Answer>(
        _ request: () async throws -> Answer
    ) async throws -> Pull<Answer> {
        do {
            return .answered(try await request())
        } catch is CancellationError {
            throw CancellationError()
        } catch  where error.isAppBuildUnsupported {
            return .stopped(.appBuildUnsupported)
        } catch {
            try Task.checkCancellation()
            await errorReporting.report(error, as: .sync)
            return .stopped(.unavailable)
        }
    }

    private func apply(
        _ changes: [SyncChange], movingTo state: SyncState,
        showingOnly shownKinds: Set<RecordKindName>
    ) async throws {
        let ownedChanges = store.recordKinds.map { kind in
            KindChanges.owned(by: kind.name, in: changes)
        }.filter { !$0.changes.isEmpty }
        await carryPhotos(in: changes)
        let revised = try await revisedManualRecords(
            in: WeightRecordSyncing().current(from: changes).records)
        try await errorReporting.reportingCacheSaveFailure {
            try await store.apply(
                SyncBoxResult(kindChanges: ownedChanges, syncState: state),
                showingOnly: shownKinds)
        }
        await discardPhotos(ofDeletedMealsIn: changes)
        exportToHealth(revised)
    }

    private static func kindsShownBeforePullEnds(in changes: [SyncChange]) -> Set<RecordKindName> {
        MealSyncing().current(from: changes).removedMealIds.isEmpty ? [.notice] : [.notice, .meal]
    }

    private func syncStateReadingCurrentKinds() async throws -> SyncState {
        guard let saved = try await store.syncState() else {
            return .beforeInitialPull(reading: readableKinds)
        }
        let state = saved.reading(readableKinds)
        if state != saved {
            try await errorReporting.reportingCacheSaveFailure {
                try await store.apply(SyncBoxResult(syncState: state))
            }
        }
        return state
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
