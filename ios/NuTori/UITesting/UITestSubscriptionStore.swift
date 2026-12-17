#if DEBUG
    import Foundation
    import NuToriCore

    nonisolated struct UITestSubscriptionStore: SubscriptionStore {
        let purchaseResult: PurchaseResult

        enum PurchaseResult {
            case cancels
            case succeeds
        }

        func products(ids: [String]) async throws -> [SubscriptionProduct] {
            []
        }

        func purchaseMonthly(appAccountToken: UUID) -> AppStorePurchaseAttempt {
            switch purchaseResult {
            case .cancels:
                .cancelled
            case .succeeds:
                .purchased(
                    AppStoreTransaction(id: 1, signedTransaction: "ui-test-signed-transaction"))
            }
        }

        func transactionUpdates() -> AsyncStream<AppStoreTransaction> {
            AsyncStream { $0.finish() }
        }

        func unfinishedTransactions() async -> [AppStoreTransaction] {
            []
        }

        func currentEntitlements() async -> [AppStoreTransaction] {
            []
        }

        func syncWithAppStore() async -> AppStoreSyncResult {
            .synced
        }

        func finish(_ transaction: AppStoreTransaction) async {}

        func autoRenewal() async -> SubscriptionPurchases.AutoRenewal {
            .unknown
        }
    }
#endif
