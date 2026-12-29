public struct SyncHistoryPage: Sendable, Equatable {
    public let changes: [SyncChange]
    public let nextBeforeSequence: Int?

    public init(changes: [SyncChange], nextBeforeSequence: Int?) {
        self.changes = changes
        self.nextBeforeSequence = nextBeforeSequence
    }
}
