import Foundation

enum PublicPages {
    static let terms = URL(string: "https://nu-tori.app/terms")!
    static let privacyPolicy = URL(string: "https://nu-tori.app/privacy")!
    static let usageData = URL(string: "https://nu-tori.app/privacy#usage-data")!
    static let legal = URL(string: "https://nu-tori.app/legal")!
    static let dailyGuide = URL(string: "https://nu-tori.app/daily-guide")!
    static let appStoreReview = URL(
        string: "https://apps.apple.com/app/id6816842705?action=write-review")!

    static func linkedText(_ markdown: String) -> AttributedString {
        (try? AttributedString(
            markdown: markdown,
            options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace)))
            ?? AttributedString(markdown)
    }
}
