import Foundation
import NuToriCore
import Testing

extension Meal {
    static func fixture(
        eatenAt: String,
        utcOffsetSeconds: Int = 9 * 3600,
        sentAt: String,
        in sentTimeZoneIdentifier: String = "Asia/Tokyo",
        id: UUID = UUID(),
        entry: Meal.Entry = .picked,
        photoIds: [UUID] = [UUID()],
        caption: String? = nil
    ) throws -> Meal {
        try Meal(
            id: id,
            eatenAt: Date(eatenAt, strategy: .iso8601),
            eatenUtcOffsetSeconds: utcOffsetSeconds,
            sentAt: Date(sentAt, strategy: .iso8601),
            sentTimeZone: #require(TimeZone(identifier: sentTimeZoneIdentifier)),
            entry: entry,
            photoIds: photoIds,
            caption: caption
        )
    }
}
