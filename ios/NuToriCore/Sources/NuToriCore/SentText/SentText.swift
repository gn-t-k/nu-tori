public import Foundation

public struct SentText: Hashable, Sendable {
    public let id: UUID
    public let body: String
    public let sentAt: Date
    public let timeZone: TimeZone
    public let photoIds: [UUID]

    public init(id: UUID, body: String, sentAt: Date, timeZone: TimeZone, photoIds: [UUID] = []) {
        self.id = id
        self.body = body
        self.sentAt = sentAt
        self.timeZone = timeZone
        self.photoIds = photoIds
    }

    static func acceptedBody(typed: String) -> String? {
        AcceptedRange.sentTextBodyTrimmedLength.bounds.acceptedText(typed: typed)
    }
}
