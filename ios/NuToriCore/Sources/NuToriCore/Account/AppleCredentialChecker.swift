public protocol AppleCredentialChecker: Sendable {
    func credentialState(forAppleUserId appleUserId: String) async throws -> AppleCredentialState
}
