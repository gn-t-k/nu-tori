public import Foundation

public struct PickedPhoto: Hashable, Sendable {
    public let id: UUID
    public let takenTime: PhotoTakenTime

    public init(id: UUID, takenTime: PhotoTakenTime) {
        self.id = id
        self.takenTime = takenTime
    }
}
