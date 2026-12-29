import NuToriCore

final class SyncEngineSourceMock: SyncEngineSource, Sendable {
    static func ok(
        accountId: String, keychain: SessionKeychainMock,
        engine: @escaping @Sendable (String) -> SyncEngine
    ) -> SyncEngineSourceMock {
        SyncEngineSourceMock(accountId: accountId, keychain: keychain, makeEngine: engine)
    }

    func hasSession() async -> Bool {
        (try? await keychain.sessionToken()) != nil
    }

    func signedInAccountId() async -> String? {
        accountId
    }

    func engine(accountId: String) async -> SyncEngine {
        makeEngine(accountId)
    }

    private let accountId: String
    private let keychain: SessionKeychainMock
    private let makeEngine: @Sendable (String) -> SyncEngine

    private init(
        accountId: String, keychain: SessionKeychainMock,
        makeEngine: @escaping @Sendable (String) -> SyncEngine
    ) {
        self.accountId = accountId
        self.keychain = keychain
        self.makeEngine = makeEngine
    }
}
