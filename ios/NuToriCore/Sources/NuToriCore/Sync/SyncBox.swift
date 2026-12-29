// 送り待ちに足すものとヘルスケアの同期の進み具合は先に1つの保存で書き、キャッシュをそのあとに保存する（ADR-0022）
public protocol SyncBox: Sendable {
    func pendingEntries() async throws -> [PendingEntry]

    func syncState() async throws -> SyncState?

    func apply(_ result: SyncBoxResult) async throws

    func apply(_ result: SyncBoxResult, showingOnly kinds: Set<RecordKindName>) async throws

    func showHeld() async

    func eraseAll() async throws

    var recordKinds: [any SyncedRecordKind] { get }
}
