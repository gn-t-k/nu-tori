import Foundation

extension AcceptedBounds {
    func acceptedText(typed: String) -> String? {
        let text = typed.trimmingCharacters(in: .whitespacesAndNewlines)
        return contains(Double(text.unicodeScalars.count)) ? text : nil
    }

    func fieldText(typed: String) -> String {
        let leadingSpace = typed.prefix { $0.isWhitespace }
        var length = 0
        let limited = typed.dropFirst(leadingSpace.count).prefix { character in
            length += character.unicodeScalars.count
            return length <= Int(upperBound)
        }
        return String(leadingSpace + limited)
    }
}
