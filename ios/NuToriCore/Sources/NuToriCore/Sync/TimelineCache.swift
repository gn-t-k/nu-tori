public import Observation

@MainActor
@Observable
public final class TimelineCache {
    public private(set) var records: TimelineCacheRecords?

    public nonisolated init() {}

    public func hold(_ kinds: Set<RecordKindName>) {
        heldKinds.formUnion(kinds)
    }

    public func refreshHeld(from store: any SyncBox & RecordCacheReading) async {
        let kinds = heldKinds
        heldKinds = []
        await refresh(kinds, from: store)
    }

    public func refresh(
        _ kinds: Set<RecordKindName>, from store: any SyncBox & RecordCacheReading
    ) async {
        staleKinds.formUnion(kinds)
        let previous = lastRefresh
        let refresh = Task {
            await previous?.value
            await readStaleKinds(from: store)
        }
        lastRefresh = refresh
        await refresh.value
    }

    @ObservationIgnored private var heldKinds: Set<RecordKindName> = []
    @ObservationIgnored private var staleKinds = Set(RecordKindName.allCases)
    @ObservationIgnored private var lastRefresh: Task<Void, Never>?

    private func readStaleKinds(from store: any SyncBox & RecordCacheReading) async {
        let kinds = staleKinds
        staleKinds = []
        do {
            switch try await TimelineCacheRecords.reading(
                kinds, over: records, holdsOthers: !heldKinds.isEmpty, from: store)
            {
            case .unchanged: break
            case .changed(let read): records = read
            case .initialPullInProgress:
                staleKinds = Set(RecordKindName.allCases)
                if records != .beforeInitialPull {
                    records = .beforeInitialPull
                }
            }
        } catch {
            staleKinds.formUnion(kinds)
        }
    }
}
