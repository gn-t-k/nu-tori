public struct AppStoreTransaction: Sendable, Hashable {
    public let id: UInt64
    public let signedTransaction: String

    public init(id: UInt64, signedTransaction: String) {
        self.id = id
        self.signedTransaction = signedTransaction
    }
}
