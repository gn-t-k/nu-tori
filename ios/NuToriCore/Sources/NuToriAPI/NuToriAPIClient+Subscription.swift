public import Foundation

extension NuToriAPIClient {
    public func issueAppAccountToken() async throws -> AppAccountTokenResult {
        switch try await client.issueAppAccountToken() {
        case .ok(let ok):
            let body = try ok.body.json
            guard let token = UUID(uuidString: body.appAccountToken) else {
                throw MalformedAppAccountTokenError()
            }
            return .issued(token)
        case .unauthorized:
            return .sessionExpired
        case .tooManyRequests:
            return .rateLimited
        case .undocumented(let statusCode, _):
            throw UndocumentedStatusError(statusCode: statusCode)
        }
    }

    public func reportSubscriptionTransaction(
        requestId: UUID, signedTransaction: String, trigger: SubscriptionTransactionTrigger
    ) async throws -> SubscriptionTransactionReportResult {
        let output = try await client.reportSubscriptionTransaction(
            body: .json(
                .init(
                    requestId: requestId.canonicalString,
                    signedTransaction: signedTransaction,
                    trigger: .init(trigger))))
        switch output {
        case .ok(let ok):
            switch try ok.body.json {
            case .linked(let linked):
                return .linked(
                    linked.changes.map {
                        RecordKindWireCodings.change(
                            wireKind: $0.kind, recordId: $0.recordId, record: $0.record)
                    })
            case .ownedByOtherAccount:
                return .ownedByOtherAccount
            }
        case .badRequest:
            return .badRequest
        case .unauthorized:
            return .sessionExpired
        case .unprocessableContent(let response):
            return .rejected(.init(try response.body.json.code))
        case .tooManyRequests:
            return .rateLimited
        case .undocumented(let statusCode, _):
            throw UndocumentedStatusError(statusCode: statusCode)
        }
    }

    public enum AppAccountTokenResult: Sendable, Equatable {
        case issued(UUID)
        case sessionExpired
        case rateLimited
    }

    public enum SubscriptionTransactionReportResult: Sendable, Equatable {
        case linked([SyncChange])
        case ownedByOtherAccount
        case badRequest
        case sessionExpired
        case rejected(SubscriptionTransactionRejection)
        case rateLimited
    }

    public enum SubscriptionTransactionTrigger: Sendable, Equatable {
        case purchase
        case restore
        case transactionUpdates
    }

    public enum SubscriptionTransactionRejection: Sendable, Equatable {
        case unverified
        case environmentUnsupported
        case unknownProduct
        case expiresDateMissing

        init(_ code: Components.Schemas.SubscriptionTransactionRejection.CodePayload) {
            switch code {
            case .transactionUnverified: self = .unverified
            case .environmentUnsupported: self = .environmentUnsupported
            case .productUnknown: self = .unknownProduct
            case .expiresDateMissing: self = .expiresDateMissing
            }
        }
    }

    struct MalformedAppAccountTokenError: Error {}
}

extension Operations.ReportSubscriptionTransaction.Input.Body.JsonPayload.TriggerPayload {
    fileprivate init(_ trigger: NuToriAPIClient.SubscriptionTransactionTrigger) {
        switch trigger {
        case .purchase: self = .purchase
        case .restore: self = .restore
        case .transactionUpdates: self = .transactionUpdates
        }
    }
}
