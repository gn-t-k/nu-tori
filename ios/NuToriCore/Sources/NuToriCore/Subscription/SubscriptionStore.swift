import Foundation

public protocol SubscriptionStore: Sendable {
    func products(ids: [String]) async throws -> [SubscriptionProduct]

    func transactionUpdates() -> AsyncStream<AppStoreTransaction>

    func unfinishedTransactions() async -> [AppStoreTransaction]

    func currentEntitlements() async -> [AppStoreTransaction]

    func syncWithAppStore() async -> AppStoreSyncResult

    func finish(_ transaction: AppStoreTransaction) async

    func autoRenewal() async -> SubscriptionPurchases.AutoRenewal
}

public enum AppStoreSyncResult: Sendable {
    case synced
    case cancelled
    case failed(any Error)
}
