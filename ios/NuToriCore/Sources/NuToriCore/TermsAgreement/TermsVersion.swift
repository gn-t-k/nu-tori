public enum TermsVersion {
    // サーバーの `currentTermsVersion` と同じ文字列にする。合わないと同意が書かれず、同意のシートで取り直しになる（docs/agents/privacy.md）
    public static let shownAtSignIn = "1"
}
