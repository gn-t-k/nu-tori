public import Foundation
public import OpenAPIRuntime
import OpenAPIURLSession

public struct NuToriAPIClient: Sendable {
    public init(
        environment: APIEnvironment,
        appBuildGate: AppBuildGate,
        sessionToken: @escaping @Sendable () async -> String?
    ) {
        self.init(
            serverURL: environment.serverURL,
            appBuildGate: appBuildGate,
            sessionToken: sessionToken
        )
    }

    public init(
        serverURL: URL,
        appBuildGate: AppBuildGate,
        sessionToken: @escaping @Sendable () async -> String?
    ) {
        self.init(
            serverURL: serverURL,
            transport: URLSessionTransport(),
            appBuildGate: appBuildGate,
            sessionToken: sessionToken
        )
    }

    public init(
        serverURL: URL,
        transport: any ClientTransport,
        appBuildGate: AppBuildGate,
        sessionToken: @escaping @Sendable () async -> String?
    ) {
        self.serverURL = serverURL
        self.appBuildGate = appBuildGate
        self.sessionToken = sessionToken
        client = Client(
            serverURL: serverURL,
            transport: transport,
            middlewares: [
                SessionTokenMiddleware(sessionToken: sessionToken),
                AppBuildMiddleware(gate: appBuildGate),
            ]
        )
    }

    public func startSession(
        idToken: String,
        nonce: String,
        authorizationCode: String,
        timeZone: TimeZone,
        agreedTermsVersion: String
    ) async throws -> StartSessionResult {
        let output = try await client.createSession(
            body: .json(
                .init(
                    idToken: idToken,
                    nonce: nonce,
                    authorizationCode: authorizationCode,
                    timeZone: timeZone.identifier,
                    agreedTermsVersion: agreedTermsVersion
                )
            )
        )
        switch output {
        case .created(let created):
            let body = try created.body.json
            return .started(sessionToken: body.sessionToken, accountId: body.accountId)
        case .unauthorized:
            return .rejected
        case .undocumented(let statusCode, _):
            throw UndocumentedStatusError(statusCode: statusCode)
        }
    }

    public func deleteAccount() async throws -> DeleteAccountResult {
        switch try await client.deleteAccount() {
        case .noContent:
            return .deleted
        case .unauthorized:
            return .sessionExpired
        case .tooManyRequests:
            return .rateLimited
        case .undocumented(let statusCode, _):
            throw UndocumentedStatusError(statusCode: statusCode)
        }
    }

    public enum StartSessionResult: Sendable, Equatable {
        case started(sessionToken: String, accountId: String)
        case rejected
    }

    public enum DeleteAccountResult: Sendable, Equatable {
        case deleted
        case sessionExpired
        case rateLimited
    }

    public struct UndocumentedStatusError: Error, Equatable {
        public let statusCode: Int
    }

    let client: Client
    let serverURL: URL
    let appBuildGate: AppBuildGate
    let sessionToken: @Sendable () async -> String?
}
