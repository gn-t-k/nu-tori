import Foundation
import Synchronization

public final class UsualDishFilter: Sendable {
    public init(reading: @escaping @Sendable (_ name: String) -> String?) {
        self.reading = reading
    }

    public func shown(_ candidates: [UsualDishCandidate], typed: String) -> [UsualDishCandidate] {
        guard let word = Self.word(in: typed) else {
            return Array(candidates.prefix(UsualDishCandidate.initiallyShownCount))
        }
        let comparableWord = Self.comparable(word)
        return candidates.filter { candidate in
            comparableNames(of: candidate.dish.name).contains { $0.contains(comparableWord) }
        }
    }

    static func word(in typed: String) -> String? {
        let word = typed.trimmingCharacters(in: .whitespacesAndNewlines)
        return word.isEmpty ? nil : word
    }

    private let reading: @Sendable (_ name: String) -> String?
    private let namesByDishName = Mutex<[String: [String]]>([:])

    private func comparableNames(of dishName: String) -> [String] {
        if let known = namesByDishName.withLock({ $0[dishName] }) {
            return known
        }
        let names = [dishName, reading(dishName)].compactMap { $0.map(Self.comparable) }
        namesByDishName.withLock { $0[dishName] = names }
        return names
    }

    // Foundation のカタカナからひらがなへの変換は、「カレー」を「かれえ」にして、打った「かれー」と合わなくなる
    private static func comparable(_ text: String) -> String {
        let folded = text.precomposedStringWithCompatibilityMapping.lowercased()
        var hiragana = String.UnicodeScalarView()
        for scalar in folded.unicodeScalars {
            hiragana.append(Self.hiragana(of: scalar))
        }
        return String(hiragana)
    }

    private static func hiragana(of scalar: Unicode.Scalar) -> Unicode.Scalar {
        guard ("ァ"..."ヶ").contains(scalar) else { return scalar }
        return Unicode.Scalar(scalar.value - 0x60) ?? scalar
    }
}
