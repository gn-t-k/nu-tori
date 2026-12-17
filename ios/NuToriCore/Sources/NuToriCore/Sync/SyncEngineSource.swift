public protocol SyncEngineSource: Sendable {
    func hasSession() async -> Bool

    func signedInAccountId() async -> String?

    func engine(accountId: String) async -> SyncEngine
}
