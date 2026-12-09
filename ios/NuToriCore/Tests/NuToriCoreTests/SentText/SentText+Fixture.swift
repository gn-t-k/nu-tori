import Foundation
import NuToriCore
import Testing

extension SentText {
    static func fixture(
        _ body: String = "朝はパン",
        sentAt: String,
        in timeZoneIdentifier: String = "Asia/Tokyo",
        id: UUID = UUID()
    ) throws -> SentText {
        try SentText(
            id: id, body: body, sentAt: Date(sentAt, strategy: .iso8601),
            timeZone: #require(TimeZone(identifier: timeZoneIdentifier)))
    }
}
