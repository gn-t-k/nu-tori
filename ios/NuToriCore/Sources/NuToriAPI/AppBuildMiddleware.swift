import Foundation
import HTTPTypes
import OpenAPIRuntime

struct AppBuildMiddleware: ClientMiddleware {
    static let headerName = "X-App-Build"

    let gate: AppBuildGate

    @concurrent func intercept(
        _ request: HTTPRequest,
        body: HTTPBody?,
        baseURL: URL,
        operationID: String,
        next:
            @concurrent @Sendable (HTTPRequest, HTTPBody?, URL) async throws -> (
                HTTPResponse, HTTPBody?
            )
    ) async throws -> (HTTPResponse, HTTPBody?) {
        var request = request
        request.headerFields[HTTPField.Name(Self.headerName)!] = String(gate.build)
        let (response, responseBody) = try await next(request, body, baseURL)
        switch await gate.receive(statusCode: response.status.code) {
        case .unsupported:
            throw AppBuildUnsupportedError()
        case .supported:
            return (response, responseBody)
        }
    }
}
