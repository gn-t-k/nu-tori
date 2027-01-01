import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedSentText {
    @Attribute(.unique) var sentTextId: UUID
    var body: String
    var sentAt: Date
    var timeZoneIdentifier: String
    var photoIds: [UUID] = []

    init(_ sentText: SentText) {
        sentTextId = sentText.id
        body = ""
        sentAt = .distantPast
        timeZoneIdentifier = ""
        apply(sentText)
    }

    func apply(_ sentText: SentText) {
        body = sentText.body
        sentAt = sentText.sentAt
        timeZoneIdentifier = sentText.timeZone.identifier
        photoIds = sentText.photoIds
    }

    func sentText() -> SentText? {
        TimeZone(identifier: timeZoneIdentifier).map {
            SentText(
                id: sentTextId, body: body, sentAt: sentAt, timeZone: $0, photoIds: photoIds)
        }
    }
}
