#if canImport(Darwin)
    import Foundation

    public enum DishNameReading {
        // カタカナの語まで読みに置き換えると、「ソテー」が「そてえ」になって、打った「そてー」と合わなくなる
        public static func hiragana(of name: String) -> String {
            let characters = name as NSString
            let tokenizer = CFStringTokenizerCreate(
                nil, name as CFString, CFRange(location: 0, length: characters.length),
                kCFStringTokenizerUnitWordBoundary, Locale(identifier: "ja") as CFLocale)
            var reading = ""
            while !CFStringTokenizerAdvanceToNextToken(tokenizer).isEmpty {
                let range = CFStringTokenizerGetCurrentTokenRange(tokenizer)
                let word = characters.substring(
                    with: NSRange(location: range.location, length: range.length))
                let latin =
                    CFStringTokenizerCopyCurrentTokenAttribute(
                        tokenizer, kCFStringTokenizerAttributeLatinTranscription) as? String
                if word.unicodeScalars.contains(where: \.properties.isIdeographic),
                    let hiragana = latin?.applyingTransform(.latinToHiragana, reverse: false)
                {
                    reading += hiragana
                } else {
                    reading += word
                }
            }
            return reading
        }
    }
#endif
