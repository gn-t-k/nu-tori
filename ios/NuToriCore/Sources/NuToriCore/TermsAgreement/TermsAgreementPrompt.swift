public import Foundation
public import NuToriAPI

public actor TermsAgreementPrompt {
    public init(
        client: NuToriAPIClient,
        analytics: any AnalyticsSession,
        newRequestId: @escaping @Sendable () -> UUID = { UUID() }
    ) {
        self.client = client
        self.analytics = analytics
        self.newRequestId = newRequestId
    }

    public func sheetOnOpen() async -> TermsAgreementSheet? {
        guard
            case .required(let termsVersion) = try? await client.termsAgreementRequirement()
        else { return nil }
        return TermsAgreementSheet(termsVersion: termsVersion)
    }

    public func sheetPresented() async {
        await analytics.capture(.termsAgreementSheetShown)
    }

    public func agree(to sheet: TermsAgreementSheet) async -> AgreeOutcome {
        let requestId = requestIds[sheet.termsVersion] ?? newRequestId()
        requestIds[sheet.termsVersion] = requestId
        let result: NuToriAPIClient.AgreeToTermsResult
        do {
            result = try await client.agreeToTerms(
                requestId: requestId, termsVersion: sheet.termsVersion)
        } catch {
            return .notAgreed(RequestFailureReason(error))
        }
        switch result {
        case .agreed:
            await analytics.capture(.termsAgreed)
            return .agreed
        case .badRequest, .sessionExpired, .unknownTermsVersion, .rateLimited:
            return .notAgreed(.retryLater)
        }
    }

    public enum AgreeOutcome: Sendable, Equatable {
        case agreed
        case notAgreed(RequestFailureReason)
    }

    private let client: NuToriAPIClient
    private let analytics: any AnalyticsSession
    private let newRequestId: @Sendable () -> UUID
    private var requestIds: [String: UUID] = [:]
}
