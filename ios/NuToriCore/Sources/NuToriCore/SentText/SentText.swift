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
        AcceptedRange.sentTextBodyTrimmedLength.bounds.acceptedText(typed: typed)
    }
}
