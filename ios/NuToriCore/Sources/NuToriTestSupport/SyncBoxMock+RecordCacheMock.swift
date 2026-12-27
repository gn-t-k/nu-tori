public import NuToriCore

extension SyncBoxMock where Cache == RecordCacheMock {
    public static func ok(
        records: [WeightRecord] = [],
        accountSettings: AccountSettings? = nil,
        pendingWeightRecordWrites: [PendingWeightRecordWrite] = [],
        pendingEntries: [PendingEntry] = [],
        recordKinds: [any RecordKind<RecordCacheMock>] = [],
        state: SyncState? = nil,
        healthState: HealthSyncState = .initial
    ) throws -> SyncBoxMock<RecordCacheMock> {
        let cache = RecordCacheMock()
        for record in records {
            cache.weightRecordCache.upsert(record)
        }
        if let accountSettings {
            cache.accountSettingsCache.write(accountSettings)
        }
        return SyncBoxMock(
            kinds: .ok(extra: recordKinds), cache: cache,
            pendingEntries: try pendingWeightRecordWrites.map { try $0.entry() } + pendingEntries,
            state: state, healthState: healthState)
    }

    public static func error(
        _ error: any Error,
        records: [WeightRecord] = [],
        state: SyncState? = nil,
        writesOnly: Bool = false
    ) -> SyncBoxMock<RecordCacheMock> {
        let cache = RecordCacheMock()
        for record in records {
            cache.weightRecordCache.upsert(record)
        }
        return SyncBoxMock(
            kinds: .ok(), cache: cache, state: state,
            failure: writesOnly ? nil : error, writeFailure: writesOnly ? error : nil)
    }

    /// 送り待ちは保存でき、そのあとのキャッシュの保存で落ちる
    public static func cacheError(_ error: any Error) -> SyncBoxMock<RecordCacheMock> {
        SyncBoxMock(kinds: .ok(), cache: RecordCacheMock(), cacheFailure: error)
    }
}
