public import Foundation

public struct PersonalNote: Hashable, Sendable, Identifiable {
    public let id: UUID
    public let body: String
    public let addedAt: Date

    public init(id: UUID, body: String, addedAt: Date) {
        self.id = id
        self.body = body
        self.addedAt = addedAt
    }
}
