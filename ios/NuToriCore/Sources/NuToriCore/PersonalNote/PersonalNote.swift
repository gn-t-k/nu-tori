public import Foundation

public struct PersonalNote: Hashable, Sendable, Identifiable {
    public let id: UUID
    public let body: String
    public let addedAt: Date

    public init(id: UUID, body: String, addedAt: Date) {
        self.id = id
        self.body = body
        self.addedAt = addedAt
    }

    public static func acceptedBody(typed: String) -> String? {
        AcceptedRange.personalNoteBodyTrimmedLength.bounds.acceptedText(typed: typed)
    }

    public static func bodyFieldText(typed: String) -> String {
        AcceptedRange.personalNoteBodyTrimmedLength.bounds.fieldText(typed: typed)
    }

    public static let countLimit = Int(AcceptedRange.personalNoteCount.bounds.upperBound)

    public static func canAdd(toCount count: Int) -> Bool {
        AcceptedRange.personalNoteCount.bounds.contains(Double(count + 1))
    }
}
