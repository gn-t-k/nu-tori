import Foundation

public enum PersonalNoteLimit: Hashable, Sendable {
    case count
    case totalLength

    static func exceeded(saving body: String, over noteId: UUID?, in notes: [PersonalNote])
        -> PersonalNoteLimit?
    {
        let current = notes.map(\.body)
        let next = notes.filter { $0.id != noteId }.map(\.body) + [body]
        if next.count > current.count,
            !AcceptedRange.personalNoteCount.bounds.contains(Double(next.count))
        {
            return .count
        }
        if totalLength(of: next) > totalLength(of: current),
            !AcceptedRange.personalNoteTotalLength.bounds.contains(Double(totalLength(of: next)))
        {
            return .totalLength
        }
        return nil
    }

    public var reason: String {
        switch self {
        case .count:
            "上限の \(Self.upperBound(of: .personalNoteCount)) 件です。使わないものを削除すると足せます。"
        case .totalLength:
            "全部で \(Self.upperBound(of: .personalNoteTotalLength)) 字までです。使わないものを削除するか、短くすると保存できます。"
        }
    }

    private static func totalLength(of bodies: [String]) -> Int {
        bodies.reduce(0) { $0 + $1.unicodeScalars.count }
    }

    private static func upperBound(of range: AcceptedRange) -> String {
        Int(range.bounds.upperBound).formatted()
    }
}
