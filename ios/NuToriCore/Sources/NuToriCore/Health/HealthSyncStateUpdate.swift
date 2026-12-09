public enum HealthSyncStateUpdate: Sendable, Equatable {
    case anchor(HealthAnchor)
    case hasWrittenCachedManualRecords(Bool)

    public func applied(to state: HealthSyncState) -> HealthSyncState {
        switch self {
        case .anchor(let anchor):
            HealthSyncState(
                anchor: anchor, hasWrittenCachedManualRecords: state.hasWrittenCachedManualRecords)
        case .hasWrittenCachedManualRecords(let hasWritten):
            HealthSyncState(anchor: state.anchor, hasWrittenCachedManualRecords: hasWritten)
        }
    }
}
