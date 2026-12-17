public import Foundation
public import NuToriAPI

public actor SubscriptionPurchases {
    public init(
        store: any SubscriptionStore,
        client: NuToriAPIClient,
        applyReportedChanges: @escaping @Sendable ([SyncChange]) async throws -> Void,
        errorReporting: any ErrorReportingSession,
        signedInAccountId: @escaping @Sendable () async -> String?,
        newRequestId: @escaping @Sendable () -> UUID = { UUID() }
    ) {
        self.store = store
        self.client = client
        self.applyReportedChanges = applyReportedChanges
        self.errorReporting = errorReporting
        self.signedInAccountId = signedInAccountId
        self.newRequestId = newRequestId
    }

    public func appAccountToken() async -> AppAccountTokenOutcome {
        do {
            guard case .issued(let token) = try await client.issueAppAccountToken() else {
                return .unavailable(.retryLater)
            }
            return .issued(token)
        } catch {
            return .unavailable(RequestFailureReason(error))
        }
    }

    public func reportPurchase(_ transaction: AppStoreTransaction) async -> PurchaseOutcome {
        switch await report(transaction, trigger: .purchase) {
        case .linked: .linked
        case .ownedByOtherAccount: .ownedByOtherAccount
        case .rejected: .rejected
        case .notReported(let reason): .notLinkedYet(reason)
        }
    }

    public func reportUnfinishedTransactions() async {
        for transaction in await store.unfinishedTransactions() {
            _ = await report(transaction, trigger: .transactionUpdates)
        }
    }

    public func watchTransactionUpdates() async {
        for await transaction in store.transactionUpdates() {
            _ = await report(transaction, trigger: .transactionUpdates)
        }
    }

    // 突き合わせられなくても、端末にある今使える取引を知らせる。StoreKit は今使える取引を自動で最新に保ち、新しい端末でも最初の起動から読める。TestFlight では、パスワードを入れたあとに `AppStore.sync()` が投げることがある（#829）
    public func restore() async -> RestoreOutcome {
        var syncFailure: (any Error)?
        switch await store.syncWithAppStore() {
        case .synced: break
        case .cancelled: return .cancelled
        case .failed(let error):
            await errorReporting.report(error, as: .appStoreSync)
            syncFailure = error
        }
        var outcomes: [ReportOutcome] = []
        for transaction in await store.currentEntitlements() {
            outcomes.append(await report(transaction, trigger: .restore))
        }
        if outcomes.isEmpty, let syncFailure {
            return .failed(RequestFailureReason(syncFailure))
        }
        return RestoreOutcome(outcomes)
    }

    public func autoRenewal() async -> AutoRenewal {
        await store.autoRenewal()
    }

    public func products() async throws -> [SubscriptionProduct] {
        try await store.products(ids: Array(SubscriptionProduct.ids.keys))
            .sorted { $0.plan == .monthly && $1.plan == .yearly }
    }

    public enum PurchaseOutcome: Sendable, Equatable {
        case linked
        case ownedByOtherAccount
        case notLinkedYet(RequestFailureReason)
        case rejected
    }

    public enum AppAccountTokenOutcome: Sendable, Equatable {
        case issued(UUID)
        case unavailable(RequestFailureReason)
    }

    public enum RestoreOutcome: Sendable, Equatable {
        case linked
        case ownedByOtherAccount
        case nothingToRestore
        case cancelled
        case failed(RequestFailureReason)

        fileprivate init(_ outcomes: [ReportOutcome]) {
            if outcomes.isEmpty {
                self = .nothingToRestore
            } else if outcomes.contains(.linked) {
                self = .linked
            } else if outcomes.contains(.ownedByOtherAccount) {
                self = .ownedByOtherAccount
            } else if outcomes.contains(.notReported(.unreachable)) {
                self = .failed(.unreachable)
            } else {
                self = .failed(.retryLater)
            }
        }
    }

    public enum AutoRenewal: Sendable, Equatable {
        case on
        case off
        case unknown
    }

    fileprivate enum ReportOutcome: Sendable, Equatable {
        case linked
        case ownedByOtherAccount
        case rejected
        case notReported(RequestFailureReason)
    }

    private let store: any SubscriptionStore
    private let client: NuToriAPIClient
    private let applyReportedChanges: @Sendable ([SyncChange]) async throws -> Void
    private let errorReporting: any ErrorReportingSession
    private let signedInAccountId: @Sendable () async -> String?
    private let newRequestId: @Sendable () -> UUID

    // 知らせている途中の取引。`Transaction.updates` と終えていない取引に同じ取引が流れても、1度だけ送る
    private var inFlight: [UInt64: Task<ReportOutcome, Never>] = [:]
    private var settled: [SettledReport: ReportOutcome] = [:]
    private var requestIds: [UInt64: UUID] = [:]

    private func report(
        _ transaction: AppStoreTransaction, trigger: NuToriAPIClient.SubscriptionTransactionTrigger
    )
        async -> ReportOutcome
    {
        let settledReport = SettledReport(
            accountId: await signedInAccountId(), transactionId: transaction.id)
        if let running = inFlight[transaction.id] {
            return await running.value
        }
        if trigger != .restore, let outcome = settled[settledReport] {
            return outcome
        }
        let task = Task { await self.send(transaction, trigger: trigger, as: settledReport) }
        inFlight[transaction.id] = task
        let outcome = await task.value
        inFlight[transaction.id] = nil
        return outcome
    }

    private func send(
        _ transaction: AppStoreTransaction, trigger: NuToriAPIClient.SubscriptionTransactionTrigger,
        as settledReport: SettledReport
    )
        async -> ReportOutcome
    {
        let requestId = requestIds[transaction.id] ?? newRequestId()
        requestIds[transaction.id] = requestId
        let result: NuToriAPIClient.SubscriptionTransactionReportResult
        do {
            result = try await client.reportSubscriptionTransaction(
                requestId: requestId, signedTransaction: transaction.signedTransaction,
                trigger: trigger)
        } catch {
            return .notReported(RequestFailureReason(error))
        }
        let outcome: ReportOutcome
        switch result {
        case .linked(let changes):
            try? await applyReportedChanges(changes)
            outcome = .linked
        case .ownedByOtherAccount:
            outcome = .ownedByOtherAccount
        // 終えても、今使える取引は「購入を復元」で、本番の取引は App Store のサーバー通知で届け直せる
        case .rejected:
            outcome = .rejected
        case .badRequest, .sessionExpired, .rateLimited:
            return .notReported(.retryLater)
        }
        await store.finish(transaction)
        requestIds[transaction.id] = nil
        settled[settledReport] = outcome
        return outcome
    }

    private struct SettledReport: Hashable {
        let accountId: String?
        let transactionId: UInt64
    }
}
