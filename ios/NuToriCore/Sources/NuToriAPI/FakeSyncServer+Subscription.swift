#if DEBUG
    public import Foundation
    import HTTPTypes
    import OpenAPIRuntime

    extension FakeSyncServer {
        public static let appAccountToken = UUID(
            uuidString: "00000000-0000-4000-8000-0000000000a7")!

        public struct SubscriptionAnswers: Sendable {
            public let statusAfterLinking: SyncedSubscriptionStatus

            public init(statusAfterLinking: SyncedSubscriptionStatus) {
                self.statusAfterLinking = statusAfterLinking
            }
        }

        func issueAppAccountToken() async throws -> (HTTPResponse, HTTPBody?) {
            switch scenario.appAccountToken {
            case .hangs:
                try await Task.sleep(for: .seconds(60))
                throw URLError(.timedOut)
            case .issues:
                break
            }
            return try json(
                .ok,
                Components.Schemas.AppAccountToken(
                    appAccountToken: Self.appAccountToken.canonicalString))
        }

        func linkSubscriptionTransaction() throws -> (HTTPResponse, HTTPBody?) {
            guard let answers = scenario.subscription else {
                return (HTTPResponse(status: .notFound), nil)
            }
            let changes: [SyncChange] = [.subscriptionStatus(answers.statusAfterLinking)]
            record(changes)
            return try json(
                .ok,
                Components.Schemas.SubscriptionTransactionReport.linked(
                    .init(
                        result: .linked,
                        changes: try changes.map { try .init($0) })))
        }
    }
#endif
