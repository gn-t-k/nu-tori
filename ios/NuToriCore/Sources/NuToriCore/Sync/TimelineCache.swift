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

    private func shownInitialPull(
        reading latest: TimelineSnapshot.InitialPull?
    ) -> TimelineSnapshot.InitialPull? {
        guard latest != nil, !heldKinds.isEmpty, let shown = records?.initialPull,
            shown != .inProgress
        else { return latest }
        return shown
    }

    private func readStaleKinds(from store: any SyncBox & RecordCacheReading) async {
        let kinds = staleKinds
        staleKinds = []
        do {
            let initialPull = try await store.syncState().flatMap(
                TimelineSnapshot.InitialPull.init)
            switch try await TimelineCacheRecords.reading(
                kinds, over: records, shownAs: shownInitialPull(reading: initialPull), from: store)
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
