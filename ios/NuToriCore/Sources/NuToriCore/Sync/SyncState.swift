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

    public static let currentReadingVersion = 2

    public init(
        afterSequence: Int,
        hasCompletedInitialPull: Bool,
        readableKinds: Set<RecordKindName>,
        startedOn: String?,
        readingVersion: Int = Self.currentReadingVersion,
        awaitedHistory: AwaitedHistory?
    ) {
        self.afterSequence = afterSequence
        self.hasCompletedInitialPull = hasCompletedInitialPull
        self.readableKinds = readableKinds
        self.startedOn = startedOn
        self.readingVersion = readingVersion
        self.awaitedHistory = awaitedHistory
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
            awaitedHistory: afterSequence == 0
                ? nil : AwaitedHistory(kinds: awaitedKinds, beforeSequence: nil)
        )
    }

    func pulled(_ page: SyncChangesPage) -> SyncState {
        SyncState(
            afterSequence: page.nextAfterSequence,
            hasCompletedInitialPull: hasCompletedInitialPull
                || (!page.hasMore && awaitedHistory == nil),
            readableKinds: readableKinds,
            startedOn: page.startedOn,
            awaitedHistory: awaitedHistory
        )
    }

    func pulled(_ page: SyncHistoryPage, of kinds: Set<RecordKindName>) -> SyncState {
        SyncState(
            afterSequence: afterSequence,
            hasCompletedInitialPull: hasCompletedInitialPull || page.nextBeforeSequence == nil,
            readableKinds: readableKinds,
            startedOn: startedOn,
            awaitedHistory: page.nextBeforeSequence.map {
                AwaitedHistory(kinds: kinds, beforeSequence: $0)
            }
        )
    }
}
