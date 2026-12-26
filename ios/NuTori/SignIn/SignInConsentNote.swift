import SwiftUI

// 同意の文は、次の法令や規約のために消せない。文を変えるときは、出典を読み直してから変える
// - App Store Review Guidelines 5.1.1(ii)・5.1.2(i)
// - 個人情報保護法 28 条
// - Apple Developer Program License Agreement 3.3.3(H)
// - 個人情報保護委員会の Q&A 12-10
// - 利用規約への同意（「利用規約と特商法の表記の中身を決める」#593 の解決コメント。サインインで見せた版をサーバーに送る）
struct SignInConsentNote: View {
    var body: some View {
        // swiftlint:disable ui_forbidden_words - 規約の同意のために、AI に送ることを明示する（ADR-0018）
        Text(
            PublicPages.linkedText(
                """
                記録と写真（ヘルスケアの情報を含む）を、保存と AI による推定・返事のために、米国の会社に送ります。不具合と利用状況も送ります。
                [利用規約](\(PublicPages.terms))と[プライバシーポリシー](\(PublicPages.privacyPolicy))を確かめてから続けてください。続けると、これらに同意したことになります。
                """
            )
        )
        // swiftlint:enable ui_forbidden_words
        .font(.footnote)
        // 縦が足りないときに、最後の行（リンクの行）から黙って切れる。切らずに全部を出す
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityIdentifier("signInConsent")
    }
}
