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
            readableKinds: Set(readableKinds.compactMap(RecordKindName.init(rawValue:))),
            startedOn: startedOn,
            readingVersion: readingVersion
        )
    }

    func apply(_ state: SyncState) {
        afterSequence = state.afterSequence
        hasCompletedInitialPull = state.hasCompletedInitialPull
        readableKinds = Self.names(of: state.readableKinds)
        startedOn = state.startedOn
        readingVersion = state.readingVersion
    }

    private static func names(of kinds: Set<RecordKindName>) -> [String] {
        kinds.map(\.rawValue).sorted()
    }

    static let onlyKey = "sync-state"
}
