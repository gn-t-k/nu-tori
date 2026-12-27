import Foundation

extension AcceptedBounds {
    func acceptedText(typed: String) -> String? {
        let text = typed.trimmingCharacters(in: .whitespacesAndNewlines)
        return contains(Double(text.unicodeScalars.count)) ? text : nil
    }

    func fieldText(typed: String) -> String {
        var length = 0
        return String(
            typed.prefix { character in
                length += character.unicodeScalars.count
                return length <= Int(upperBound)
            })
    }
}
