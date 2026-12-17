public struct HealthSyncState: Sendable, Equatable {
    public let anchor: HealthAnchor?
    public let hasWrittenCachedManualRecords: Bool

    public init(anchor: HealthAnchor?, hasWrittenCachedManualRecords: Bool) {
        self.anchor = anchor
        self.hasWrittenCachedManualRecords = hasWrittenCachedManualRecords
    }

    public static let initial = HealthSyncState(anchor: nil, hasWrittenCachedManualRecords: false)
}
