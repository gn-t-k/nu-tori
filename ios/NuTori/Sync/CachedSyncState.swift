import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedSyncState {
    @Attribute(.unique) var singletonKey: String
    var afterSequence: Int
    var hasCompletedInitialPull: Bool
    var readableKinds: [String]
    var startedOn: String?
    var readingVersion: Int = 0
    var awaitedHistoryKinds: [String] = []
    var awaitedHistoryBeforeSequence: Int?
    var completeFrom: String?

    init(_ state: SyncState) {
        singletonKey = Self.onlyKey
        afterSequence = 0
        hasCompletedInitialPull = false
        readableKinds = []
        apply(state)
    }

    func syncState() -> SyncState {
        SyncState(
            afterSequence: afterSequence,
            hasCompletedInitialPull: hasCompletedInitialPull,
            readableKinds: Self.kinds(named: readableKinds),
            startedOn: startedOn,
            readingVersion: readingVersion,
            awaitedHistory: awaitedHistory(),
            completeFrom: completeFrom
        )
    }

    func apply(_ state: SyncState) {
        afterSequence = state.afterSequence
        hasCompletedInitialPull = state.hasCompletedInitialPull
        readableKinds = Self.names(of: state.readableKinds)
        startedOn = state.startedOn
        readingVersion = state.readingVersion
        awaitedHistoryKinds = Self.names(of: state.awaitedHistory?.kinds ?? [])
        awaitedHistoryBeforeSequence = state.awaitedHistory?.beforeSequence
        completeFrom = state.completeFrom
    }

    private func awaitedHistory() -> SyncState.AwaitedHistory? {
        guard !awaitedHistoryKinds.isEmpty else { return nil }
        return SyncState.AwaitedHistory(
            kinds: Self.kinds(named: awaitedHistoryKinds),
            beforeSequence: awaitedHistoryBeforeSequence)
    }

    private static func kinds(named names: [String]) -> Set<RecordKindName> {
        Set(names.compactMap(RecordKindName.init(rawValue:)))
    }

    private static func names(of kinds: Set<RecordKindName>) -> [String] {
        kinds.map(\.rawValue).sorted()
    }

    static let onlyKey = "sync-state"
}
