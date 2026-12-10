public import Foundation

public struct MealPhotoUpload: Hashable, Sendable {
    public let mealId: UUID
    public let photoId: UUID

    public init(mealId: UUID, photoId: UUID) {
        self.mealId = mealId
        self.photoId = photoId
    }

    public init?(taskDescription: String) {
        let parts = taskDescription.split(separator: "/")
        guard parts.count == 2,
            let mealId = UUID(uuidString: String(parts[0])),
            let photoId = UUID(uuidString: String(parts[1]))
        else {
            return nil
        }
        self.init(mealId: mealId, photoId: photoId)
    }

    public var taskDescription: String {
        "\(mealId.uuidString)/\(photoId.uuidString)"
    }
}
