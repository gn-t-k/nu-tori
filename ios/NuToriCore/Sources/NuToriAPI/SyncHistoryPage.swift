public struct SyncHistoryPage: Sendable, Equatable {
    public let changes: [SyncChange]
    public let nextBeforeSequence: Int?
    public let newestSequence: Int
    public let completeFrom: String?
    public let startedOn: String?

    public init(
        changes: [SyncChange], nextBeforeSequence: Int?, newestSequence: Int,
        completeFrom: String?, startedOn: String?
    ) {
        self.changes = changes
        self.nextBeforeSequence = nextBeforeSequence
        self.newestSequence = newestSequence
        self.completeFrom = completeFrom
        self.startedOn = startedOn
    }
}
