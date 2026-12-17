import Foundation
import NuToriCore
import StoreKit

nonisolated struct StoreKitSubscriptionStore: SubscriptionStore {
    func products(ids: [String]) async throws -> [SubscriptionProduct] {
        try await Product.products(for: ids).compactMap { product in
            SubscriptionProduct.ids[product.id].map {
                SubscriptionProduct(id: product.id, plan: $0, displayPrice: product.displayPrice)
            }
        }
    }

    func transactionUpdates() -> AsyncStream<AppStoreTransaction> {
        AsyncStream { continuation in
            let task = Task {
                for await verification in Transaction.updates {
                    continuation.yield(AppStoreTransaction(verification))
                }
                continuation.finish()
            }
            continuation.onTermination = { _ in task.cancel() }
        }
    }

    func unfinishedTransactions() async -> [AppStoreTransaction] {
        await Transaction.unfinished.reduce(into: []) { $0.append(AppStoreTransaction($1)) }
    }

    func currentEntitlements() async -> [AppStoreTransaction] {
        await Transaction.currentEntitlements.reduce(into: []) {
            $0.append(AppStoreTransaction($1))
        }
    }

    func syncWithAppStore() async -> AppStoreSyncResult {
        do {
            try await AppStore.sync()
            return .synced
        } catch StoreKitError.userCancelled {
            return .cancelled
        } catch StoreKitError.networkError(let error) {
            return .failed(error)
        } catch StoreKitError.systemError(let error) {
            return .failed(error)
        } catch {
            return .failed(error)
        }
    }

    func finish(_ transaction: AppStoreTransaction) async {
        for await verification in Transaction.unfinished
        where verification.unsafePayloadValue.id == transaction.id {
            await verification.unsafePayloadValue.finish()
        }
    }

    func autoRenewal() async -> SubscriptionPurchases.AutoRenewal {
        for await verification in Transaction.currentEntitlements {
            let transaction = verification.unsafePayloadValue
            guard transaction.productType == .autoRenewable,
                let status = await transaction.subscriptionStatus,
                case .verified(let renewalInfo) = status.renewalInfo
            else { continue }
            return renewalInfo.willAutoRenew ? .on : .off
        }
        return .unknown
    }
}

nonisolated extension AppStorePurchaseAttempt {
    init(_ result: Product.PurchaseResult) {
        switch result {
        case .success(let verification):
            self = .purchased(AppStoreTransaction(verification))
        case .userCancelled:
            self = .cancelled
        case .pending:
            self = .pending
        @unknown default:
            self = .cancelled
        }
    }
}

nonisolated extension AppStoreTransaction {
    fileprivate init(_ verification: VerificationResult<Transaction>) {
        self.init(
            id: verification.unsafePayloadValue.id,
            signedTransaction: verification.jwsRepresentation)
    }
}
