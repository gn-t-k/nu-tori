import Foundation

enum DecimalText {
    static func normalized(_ typed: String) -> String {
        typed.precomposedStringWithCompatibilityMapping
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }

    // 地域の設定で数字のキーボードの小数点が「,」になるので「.」と同じに読む。「1,234」の形だけは桁の区切りとして読む
    static func value(typed: String) -> Double? {
        let text = normalized(typed)
        guard !text.isEmpty else { return nil }
        if text.wholeMatch(of: /[1-9][0-9]{0,2}(,[0-9]{3})+(\.[0-9]*)?/) != nil {
            return Double(text.replacing(",", with: ""))
        }
        guard text.wholeMatch(of: /[0-9]+([.,][0-9]*)?/) != nil else { return nil }
        return Double(text.replacing(",", with: "."))
    }
}
