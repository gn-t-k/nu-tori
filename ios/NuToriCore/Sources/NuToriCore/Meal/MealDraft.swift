public import Foundation

public struct MealDraft: Hashable, Sendable {
    public let eatenAt: Date
    public let eatenUtcOffsetSeconds: Int
    public let sentAt: Date
    public let sentTimeZone: TimeZone
    public let entry: Entry
    public let photoIds: [UUID]

    public enum Entry: String, Hashable, Sendable {
        case captured
        case picked
    }

    public static func meals(
        from photos: [ComposerDraft.Photo], sentAt: Date, deviceTimeZone: TimeZone
    ) -> [MealDraft] {
        let takenPhotos = photos.map { photo in
            (
                photo: photo,
                takenTime: PhotoTakenTime(
                    exif: photo.exif, addedAt: photo.addedAt, deviceTimeZone: deviceTimeZone)
            )
        }
        return grouped(takenPhotos).map { group in
            MealDraft(
                eatenTime: group[0].takenTime,
                sentAt: sentAt,
                sentTimeZone: deviceTimeZone,
                entry: group[0].photo.entry,
                photoIds: group.map(\.photo.id)
            )
        }
    }

    private typealias TakenPhoto = (photo: ComposerDraft.Photo, takenTime: PhotoTakenTime)

    private static let groupingInterval: TimeInterval = 30 * 60
    private static let maxPhotosPerMeal = 4

    private init(
        eatenTime: PhotoTakenTime,
        sentAt: Date,
        sentTimeZone: TimeZone,
        entry: Entry,
        photoIds: [UUID]
    ) {
        eatenAt = eatenTime.instant
        eatenUtcOffsetSeconds = eatenTime.utcOffsetSeconds
        self.sentAt = sentAt
        self.sentTimeZone = sentTimeZone
        self.entry = entry
        self.photoIds = photoIds
    }

    private static func grouped(_ photos: [TakenPhoto]) -> [[TakenPhoto]] {
        let sorted = photos.enumerated()
            .sorted {
                ($0.element.takenTime.instant, $0.offset) < (
                    $1.element.takenTime.instant, $1.offset
                )
            }
            .map(\.element)
        var groups: [[TakenPhoto]] = []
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
