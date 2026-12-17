import Foundation

@MainActor
public final class HealthSyncSession {
    public let engine: HealthSyncEngine

    public init(
        engine: HealthSyncEngine,
        store: any HealthStore,
        startBackgroundDelivery:
            @escaping @Sendable (@escaping @Sendable () async -> Void) async ->
            Void
    ) {
        self.engine = engine
        self.store = store
        self.startBackgroundDelivery = startBackgroundDelivery
    }

    public func bindWakeHandler(_ handler: @escaping @Sendable () async -> Void) {
        if case .started = delivery { return }
        delivery = .bound(handler)
    }

    public func catchUpAfterTimelineSync(_ sync: () async throws -> Void) async {
        if await !isAlreadyRequested() {
            guard await requestAuthorizationAfterInitialPull() else { return }
        }
        if await importAndExportCached() {
            try? await sync()
        }
        await startDeliveryIfNeeded()
    }

    // 許可を求め終えた状態は戻らないので、一度読めていれば、ヘルスケアに聞かずに求め終えていると分かる
    public func hasReadBefore() async -> Bool {
        await engine.hasReadChanges()
    }

    public func requestAuthorizationOnFirstWeightEntry() async {
        try? await engine.requestAuthorizationOnFirstWeightEntry()
    }

    // 求めるのに失敗して許可をまだ聞いていなければ読まない（読むとヘルスケアが許可の未決定の失敗を返す）
    public func catchUpOnWeightEntry() async {
        await importChanges()
        await startDeliveryIfNeeded()
    }

    public func requestNutritionAuthorizationAfterMealRecorded() async {
        // 画面が閉じる動きの途中で許可の画面を出すと、出ないことがあるので、閉じ終わるのを待つ
        try? await Task.sleep(for: .milliseconds(600))
        try? await engine.requestNutritionAuthorizationAfterMealRecorded()
    }

    public func export(_ record: WeightRecord) async {
        try? await engine.exportWeightRecord(record)
    }

    @discardableResult
    public func importChanges() async -> Bool {
        guard await isAlreadyRequested() else { return false }
        return await importAndExportCached()
    }

    // 起動したときにも呼ぶ。ヘルスケアが閉じたアプリを起こすときは画面が作られないので、画面を開くのを待たずに見張りを登録する。
    public func startDeliveryIfNeeded() async {
        guard case .bound(let onWake) = delivery, await isAlreadyRequested() else { return }
        delivery = .started
        await startBackgroundDelivery(onWake)
    }

    private let store: any HealthStore
    private let startBackgroundDelivery:
        @Sendable (@escaping @Sendable () async -> Void) async ->
            Void
    private var delivery = Delivery.unbound

    private enum Delivery {
        case unbound
        case bound(@Sendable () async -> Void)
        case started
    }

    private func isAlreadyRequested() async -> Bool {
        (try? await store.authorizationRequestStatus()) == .alreadyRequested
    }

    private func requestAuthorizationAfterInitialPull() async -> Bool {
        do {
            try await engine.requestAuthorizationAfterInitialPull()
        } catch {
            return false
        }
        return await isAlreadyRequested()
    }

    @discardableResult
    private func importAndExportCached() async -> Bool {
        let enqueued = (try? await engine.importChanges()) ?? false
        try? await engine.exportCachedManualRecordsOnNewWriteAuthorization()
        return enqueued
    }
}
