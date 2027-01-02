import NuToriAPI

public struct SyncState: Sendable, Equatable {
    public struct AwaitedHistory: Sendable, Equatable {
        public let kinds: Set<RecordKindName>
        public let beforeSequence: Int?

        public init(kinds: Set<RecordKindName>, beforeSequence: Int?) {
            self.kinds = kinds
            self.beforeSequence = beforeSequence
        }
    }

    public let afterSequence: Int
    public let hasCompletedInitialPull: Bool
    public let readableKinds: Set<RecordKindName>
    public let startedOn: String?
    public let readingVersion: Int
    public let awaitedHistory: AwaitedHistory?
    public let completeFrom: String?

    public static let currentReadingVersion = 4

    public init(
        afterSequence: Int,
        hasCompletedInitialPull: Bool,
        readableKinds: Set<RecordKindName>,
        startedOn: String?,
        readingVersion: Int = Self.currentReadingVersion,
        awaitedHistory: AwaitedHistory?,
        completeFrom: String?
    ) {
        self.afterSequence = afterSequence
        self.hasCompletedInitialPull = hasCompletedInitialPull
        self.readableKinds = readableKinds
        self.startedOn = startedOn
        self.readingVersion = readingVersion
        self.awaitedHistory = awaitedHistory
        self.completeFrom = completeFrom
    }

    static func beforeInitialPull(reading kinds: Set<RecordKindName>) -> SyncState {
        SyncState(
            afterSequence: 0,
            hasCompletedInitialPull: false,
            readableKinds: kinds,
            startedOn: nil,
            awaitedHistory: AwaitedHistory(kinds: kinds, beforeSequence: nil),
            completeFrom: nil
        )
    }

    func reading(_ kinds: Set<RecordKindName>) -> SyncState {
        let unread =
            readingVersion < Self.currentReadingVersion
            ? kinds : kinds.subtracting(readableKinds)
        guard !unread.isEmpty else { return self }
        guard hasCompletedInitialPull else { return .beforeInitialPull(reading: kinds) }
        let awaitedKinds = unread.union(awaitedHistory?.kinds ?? [])
        return SyncState(
            afterSequence: afterSequence,
            hasCompletedInitialPull: hasCompletedInitialPull,
            readableKinds: kinds,
            startedOn: startedOn,
            awaitedHistory: AwaitedHistory(kinds: awaitedKinds, beforeSequence: nil),
            completeFrom: nil
        )
    }

    func pulled(_ page: SyncChangesPage) -> SyncState {
        SyncState(
            afterSequence: page.nextAfterSequence,
            hasCompletedInitialPull: hasCompletedInitialPull
                || (!page.hasMore && awaitedHistory == nil),
            readableKinds: readableKinds,
            startedOn: page.startedOn,
            awaitedHistory: awaitedHistory,
            completeFrom: completeFrom
        )
    }

    var nextHistoryKinds: Set<RecordKindName> {
        let kinds = awaitedHistory?.kinds ?? []
        return awaitsKindsNeededOnEveryDay
            ? kinds.filter { !$0.belongsToMealOrConversation } : kinds
    }

    var awaitsKindsNeededOnEveryDay: Bool {
        !hasCompletedInitialPull
            && awaitedHistory?.kinds.contains { !$0.belongsToMealOrConversation } == true
    }

    func pulled(_ page: SyncHistoryPage) -> SyncState {
        SyncState(
            afterSequence: startsInitialPull
                ? page.newestSequence : afterSequence,
            hasCompletedInitialPull: hasCompletedInitialPull,
            readableKinds: readableKinds,
            startedOn: page.startedOn,
            awaitedHistory: awaitedHistory(after: page),
            completeFrom: nextHistoryKinds.contains(where: \.belongsToMealOrConversation)
                ? page.completeFrom ?? completeFrom : nil
        )
    }

    private var startsInitialPull: Bool {
        !hasCompletedInitialPull
            && awaitedHistory == AwaitedHistory(kinds: readableKinds, beforeSequence: nil)
    }

    private func awaitedHistory(after page: SyncHistoryPage) -> AwaitedHistory? {
        guard let awaitedHistory else { return nil }
        if let next = page.nextBeforeSequence {
            return AwaitedHistory(kinds: awaitedHistory.kinds, beforeSequence: next)
        }
        let rest = awaitedHistory.kinds.subtracting(nextHistoryKinds)
        return rest.isEmpty ? nil : AwaitedHistory(kinds: rest, beforeSequence: nil)
    }
}
