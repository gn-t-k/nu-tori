public import Foundation

extension NuToriAPIClient {
    public func termsAgreementRequirement() async throws -> TermsAgreementRequirementResult {
        switch try await client.getTermsAgreementRequirement() {
        case .ok(let ok):
            let body = try ok.body.json
            return body.agreementRequired
                ? .required(termsVersion: body.termsVersion) : .notRequired
        case .unauthorized:
            return .sessionExpired
        case .tooManyRequests:
            return .rateLimited
        case .undocumented(let statusCode, _):
            throw UndocumentedStatusError(statusCode: statusCode)
        }
    }

    public func agreeToTerms(requestId: UUID, termsVersion: String) async throws
        -> AgreeToTermsResult
    {
        let output = try await client.agreeToTerms(
            body: .json(.init(requestId: requestId.canonicalString, termsVersion: termsVersion)))
        switch output {
        case .noContent:
            return .agreed
        case .badRequest:
            return .badRequest
        case .unauthorized:
            return .sessionExpired
        case .unprocessableContent:
            return .unknownTermsVersion
        case .tooManyRequests:
            return .rateLimited
        case .undocumented(let statusCode, _):
            throw UndocumentedStatusError(statusCode: statusCode)
        }
    }

    public enum TermsAgreementRequirementResult: Sendable, Equatable {
        case required(termsVersion: String)
        case notRequired
        case sessionExpired
        case rateLimited
    }

    public enum AgreeToTermsResult: Sendable, Equatable {
        case agreed
        case badRequest
        case sessionExpired
        case unknownTermsVersion
        case rateLimited
    }
}
