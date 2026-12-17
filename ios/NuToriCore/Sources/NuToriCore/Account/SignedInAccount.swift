public struct SignedInAccount: Sendable, Equatable {
    public let accountId: String
    public let appleUserId: String

    public init(accountId: String, appleUserId: String) {
        self.accountId = accountId
        self.appleUserId = appleUserId
    }
}
