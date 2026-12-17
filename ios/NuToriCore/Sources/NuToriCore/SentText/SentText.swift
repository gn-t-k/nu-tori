public import Foundation

public struct SentText: Hashable, Sendable {
    public let id: UUID
    public let body: String
    public let sentAt: Date
    public let timeZone: TimeZone

    public init(id: UUID, body: String, sentAt: Date, timeZone: TimeZone) {
        self.id = id
        self.body = body
        self.sentAt = sentAt
        self.timeZone = timeZone
    }

    static func acceptedBody(typed: String) -> String? {
        let body = typed.trimmingCharacters(in: .whitespacesAndNewlines)
        return AcceptedRange.sentTextBodyTrimmedLength.bounds.contains(
            Double(body.unicodeScalars.count)) ? body : nil
    }
}
