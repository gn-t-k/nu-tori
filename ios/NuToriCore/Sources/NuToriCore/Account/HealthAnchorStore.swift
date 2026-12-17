public protocol HealthAnchorStore: Sendable {
    func deleteAll() async throws
}
