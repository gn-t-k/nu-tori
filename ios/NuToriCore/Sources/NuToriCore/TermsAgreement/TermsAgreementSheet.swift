public struct TermsAgreementSheet: Sendable, Equatable {
    public let termsVersion: String

    public init(termsVersion: String) {
        self.termsVersion = termsVersion
    }
}
