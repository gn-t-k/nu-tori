import Foundation
import NuToriCore
import Synchronization

final class SubscriptionStoreMock: SubscriptionStore, Sendable {
    var finished: [UInt64] { state.withLock { $0.finished } }
    var syncCount: Int { state.withLock { $0.syncCount } }

    static func ok(
        products: [SubscriptionProduct] = [],
        unfinished: [AppStoreTransaction] = [],
        entitlements: [AppStoreTransaction] = [],
        syncResult: AppStoreSyncResult = .synced,
        autoRenewal: SubscriptionPurchases.AutoRenewal = .unknown
    ) -> SubscriptionStoreMock {
        SubscriptionStoreMock(
            products: .success(products), unfinished: unfinished,
            entitlements: entitlements, syncResult: syncResult, autoRenewal: autoRenewal)
    }

    static func error(
        _ error: any Error, autoRenewal: SubscriptionPurchases.AutoRenewal = .unknown
    ) -> SubscriptionStoreMock {
        SubscriptionStoreMock(
            products: .failure(error), unfinished: [],
            entitlements: [], syncResult: .failed(error), autoRenewal: autoRenewal)
    }

    func yieldUpdate(_ transaction: AppStoreTransaction) {
        updates.continuation.yield(transaction)
    }

    func endUpdates() {
        updates.continuation.finish()
    }

    func products(ids: [String]) async throws -> [SubscriptionProduct] {
        try productsResult.get().filter { ids.contains($0.id) }
    }

    func transactionUpdates() -> AsyncStream<AppStoreTransaction> {
        updates.stream
    }

    func unfinishedTransactions() async -> [AppStoreTransaction] {
        let finished = self.finished
        return unfinished.filter { !finished.contains($0.id) }
    }

    func currentEntitlements() async -> [AppStoreTransaction] {
        entitlements
    }

    func syncWithAppStore() async -> AppStoreSyncResult {
        state.withLock { $0.syncCount += 1 }
        return syncResult
    }

    func finish(_ transaction: AppStoreTransaction) async {
        state.withLock { $0.finished.append(transaction.id) }
    }

    func autoRenewal() async -> SubscriptionPurchases.AutoRenewal {
        autoRenewalResult
    }

    private struct State {
        var finished: [UInt64] = []
        var syncCount = 0
    }

    private let productsResult: Result<[SubscriptionProduct], any Error>
    private let unfinished: [AppStoreTransaction]
    private let entitlements: [AppStoreTransaction]
    private let syncResult: AppStoreSyncResult
    private let autoRenewalResult: SubscriptionPurchases.AutoRenewal
    private let updates = AsyncStream.makeStream(of: AppStoreTransaction.self)
    private let state = Mutex(State())

    private init(
        products: Result<[SubscriptionProduct], any Error>,
        unfinished: [AppStoreTransaction],
        entitlements: [AppStoreTransaction],
        syncResult: AppStoreSyncResult,
        autoRenewal: SubscriptionPurchases.AutoRenewal
    ) {
        productsResult = products
        self.unfinished = unfinished
        self.entitlements = entitlements
        self.syncResult = syncResult
        autoRenewalResult = autoRenewal
    }
}
