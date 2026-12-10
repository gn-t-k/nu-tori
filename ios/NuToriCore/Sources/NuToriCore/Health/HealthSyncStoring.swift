public protocol HealthSyncStoring: Sendable {
    func healthSyncState() async throws -> HealthSyncState
}
