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

    public static let currentReadingVersion = 2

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
        let awaitedKinds = unread.union(awaitedHistory?.kinds ?? [])
        return SyncState(
            afterSequence: afterSequence,
            hasCompletedInitialPull: hasCompletedInitialPull,
            readableKinds: kinds,
            startedOn: startedOn,
            awaitedHistory: afterSequence == 0 && awaitedHistory == nil
                ? nil : AwaitedHistory(kinds: awaitedKinds, beforeSequence: nil),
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

    // 目標や体重は件数が少なく、どの日の表示にも要るので、初回は食事と会話より先に取る
    var nextHistoryKinds: Set<RecordKindName> {
        let kinds = awaitedHistory?.kinds ?? []
        let needed = kinds.filter { !$0.belongsToMealOrConversation }
        return hasCompletedInitialPull || needed.isEmpty ? kinds : needed
    }

    func pulled(_ page: SyncHistoryPage) -> SyncState {
        SyncState(
            afterSequence: afterSequence == 0 ? page.newestSequence : afterSequence,
            hasCompletedInitialPull: hasCompletedInitialPull,
            readableKinds: readableKinds,
            startedOn: page.startedOn,
            awaitedHistory: awaitedHistory(after: page),
            completeFrom: nextHistoryKinds.contains(where: \.belongsToMealOrConversation)
                ? page.completeFrom ?? completeFrom : nil
        )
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
