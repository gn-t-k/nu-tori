public protocol SyncBox: Sendable {
    func pendingEntries() async throws -> [PendingEntry]

    func syncState() async throws -> SyncState?

    func apply(_ result: SyncBoxResult) async throws

    func eraseAll() async throws

    var recordKinds: [any SyncedRecordKind] { get }
}
