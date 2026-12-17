import Foundation

public struct ReplyText: Hashable, Sendable {
    public let lines: [Line]

    public init(_ body: String) {
        var lines: [Line] = []
        var paragraph: [Substring] = []
        func closeParagraph() {
            guard !paragraph.isEmpty else { return }
            lines.append(Line(.paragraph, Self.runs(paragraph.joined(separator: "\n"))))
            paragraph = []
        }
        for raw in body.split(separator: "\n", omittingEmptySubsequences: false) {
            if raw.allSatisfy(\.isWhitespace) {
                closeParagraph()
            } else if let item = Self.bulletItem(raw) {
                closeParagraph()
                lines.append(Line(.bullet, Self.runs(String(item))))
            } else if let (number, item) = Self.numberedItem(raw) {
                closeParagraph()
                lines.append(Line(.numbered(number), Self.runs(String(item))))
            } else {
                paragraph.append(raw)
            }
        }
        closeParagraph()
        self.lines = lines
    }

    public var plainText: String {
        var text = ""
        for (index, line) in lines.enumerated() {
            if index > 0 {
                let continuesList = line.kind != .paragraph && lines[index - 1].kind != .paragraph
                text += continuesList ? "\n" : "\n\n"
            }
            text += line.marker.map { $0 + " " } ?? ""
            text += line.runs.map(\.text).joined()
        }
        return text
    }

    public struct Line: Hashable, Sendable {
        public let kind: Kind
        public let runs: [Run]

        public init(_ kind: Kind, _ runs: [Run]) {
            self.kind = kind
            self.runs = runs
        }

        public var marker: String? {
            switch kind {
            case .paragraph: nil
            case .bullet: "•"
            case .numbered(let number): "\(number)."
            }
        }
    }

    public enum Kind: Hashable, Sendable {
        case paragraph
        case bullet
        case numbered(Int)
    }

    public enum Run: Hashable, Sendable {
        case plain(String)
        case bold(String)

        public var text: String {
            switch self {
            case .plain(let text), .bold(let text): text
            }
        }
    }

    private static func bulletItem(_ line: Substring) -> Substring? {
        for marker in ["- ", "* "] where line.hasPrefix(marker) {
            return line.dropFirst(marker.count)
        }
        return nil
    }

    private static func numberedItem(_ line: Substring) -> (Int, Substring)? {
        let digits = line.prefix { $0.isASCII && $0.isNumber }
        guard !digits.isEmpty, let number = Int(digits),
            line.dropFirst(digits.count).hasPrefix(". ")
        else { return nil }
        return (number, line.dropFirst(digits.count + 2))
    }

    private static func runs(_ text: String) -> [Run] {
        text.components(separatedBy: "**").enumerated().compactMap { index, part in
            guard !part.isEmpty else { return nil }
            return index.isMultiple(of: 2) ? .plain(part) : .bold(part)
        }
    }
}
