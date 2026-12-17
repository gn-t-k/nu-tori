public import Foundation

public struct SyncedAiUtterance: Sendable, Equatable {
    public let id: UUID
    public let body: String
    public let sentTextId: UUID
    public let mealIds: [UUID]

    public init(id: UUID, body: String, sentTextId: UUID, mealIds: [UUID]) {
        self.id = id
        self.body = body
        self.sentTextId = sentTextId
        self.mealIds = mealIds
    }
}
