public import Foundation

public struct MealDraft: Hashable, Sendable {
    public let eatenAt: Date
    public let eatenUtcOffsetSeconds: Int
    public let sentAt: Date
    public let sentTimeZone: TimeZone
    public let entry: Entry
    public let photoIds: [UUID]
    public let caption: String?

    public enum Entry: String, Hashable, Sendable {
        case captured
        case picked
    }

    public enum PickError: Error, Hashable, Sendable {
        case tooManyPhotos(count: Int)
    }

    public static let maxPhotosPerSelection = 10

    public static func captured(
        photoIds: [UUID],
        caption: String?,
        takenAt: Date,
        sentAt: Date,
        deviceTimeZone: TimeZone
    ) -> MealDraft {
        MealDraft(
            eatenTime: PhotoTakenTime(instant: takenAt, deviceTimeZone: deviceTimeZone),
            sentAt: sentAt,
            sentTimeZone: deviceTimeZone,
            entry: .captured,
            photoIds: photoIds,
            caption: caption
        )
    }

    public static func picked(
        _ photos: [PickedPhoto],
        sentAt: Date,
        deviceTimeZone: TimeZone
    ) throws(PickError) -> [MealDraft] {
        guard photos.count <= maxPhotosPerSelection else {
            throw .tooManyPhotos(count: photos.count)
        }
        return Self.meals(from: photos).map { mealPhotos in
            MealDraft(
                eatenTime: mealPhotos[0].takenTime,
                sentAt: sentAt,
                sentTimeZone: deviceTimeZone,
                entry: .picked,
                photoIds: mealPhotos.map(\.id),
                caption: nil
            )
        }
    }

    private static let groupingInterval: TimeInterval = 30 * 60
    public static let maxPhotosPerMeal = 4

    private init(
        eatenTime: PhotoTakenTime,
        sentAt: Date,
        sentTimeZone: TimeZone,
        entry: Entry,
        photoIds: [UUID],
        caption: String?
    ) {
        eatenAt = eatenTime.instant
        eatenUtcOffsetSeconds = eatenTime.utcOffsetSeconds
        self.sentAt = sentAt
        self.sentTimeZone = sentTimeZone
        self.entry = entry
        self.photoIds = photoIds
        self.caption = caption
    }

    private static func meals(from photos: [PickedPhoto]) -> [[PickedPhoto]] {
        let sorted = photos.enumerated()
            .sorted {
                ($0.element.takenTime.instant, $0.offset) < (
                    $1.element.takenTime.instant, $1.offset
                )
            }
            .map(\.element)
        var groups: [[PickedPhoto]] = []
        for photo in sorted {
            if let last = groups.last?.last,
                photo.takenTime.instant.timeIntervalSince(last.takenTime.instant)
                    <= groupingInterval
            {
                groups[groups.count - 1].append(photo)
            } else {
                groups.append([photo])
            }
        }
        return groups.flatMap { group in
            stride(from: 0, to: group.count, by: maxPhotosPerMeal).map {
                Array(group[$0..<min($0 + maxPhotosPerMeal, group.count)])
            }
        }
    }
}
