/// 仕様「告知と利用の停止」の同意の取り直しもこのシートを使う
public struct TermsAgreementSheet: Sendable, Equatable {
    public let termsVersion: String

    public init(termsVersion: String) {
        self.termsVersion = termsVersion
    }
}
