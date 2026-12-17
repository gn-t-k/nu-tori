public struct SyncState: Sendable, Equatable {
    public let afterSequence: Int
    public let hasCompletedInitialPull: Bool
    public let readableKinds: Set<RecordKindName>
    public let startedOn: String?

    public init(
        afterSequence: Int,
        hasCompletedInitialPull: Bool,
        readableKinds: Set<RecordKindName>,
        startedOn: String?
    ) {
        self.afterSequence = afterSequence
        self.hasCompletedInitialPull = hasCompletedInitialPull
        self.readableKinds = readableKinds
        self.startedOn = startedOn
    }
}
