import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedMeal {
    @Attribute(.unique) var mealId: UUID
    var eatenAt: Date
    var eatenUtcOffsetSeconds: Int
    var sentAt: Date
    var sentTimeZoneIdentifier: String
    var entry: String
    var sentTextId: UUID?
    var photoIds: [UUID]
    var caption: String?

    init(_ meal: Meal) {
        mealId = meal.id
        eatenAt = .distantPast
        eatenUtcOffsetSeconds = 0
        sentAt = .distantPast
        sentTimeZoneIdentifier = ""
        entry = ""
        photoIds = []
        apply(meal)
    }

    func apply(_ meal: Meal) {
        eatenAt = meal.eatenAt
        eatenUtcOffsetSeconds = meal.eatenUtcOffsetSeconds
        sentAt = meal.sentAt
        sentTimeZoneIdentifier = meal.sentTimeZone.identifier
        entry = meal.entry.storedName
        sentTextId = meal.sentTextId
        photoIds = meal.photoIds
        caption = meal.caption
    }

    func meal() -> Meal? {
        guard let sentTimeZone = TimeZone(identifier: sentTimeZoneIdentifier),
            let mealEntry = Meal.Entry(storedName: entry, sentTextId: sentTextId)
        else {
            return nil
        }
        return Meal(
            id: mealId,
            eatenAt: eatenAt,
            eatenUtcOffsetSeconds: eatenUtcOffsetSeconds,
            sentAt: sentAt,
            sentTimeZone: sentTimeZone,
            entry: mealEntry,
            photoIds: photoIds,
            caption: caption
        )
    }
}
