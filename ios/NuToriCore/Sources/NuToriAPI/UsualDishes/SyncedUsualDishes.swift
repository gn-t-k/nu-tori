public import Foundation

public struct SyncedUsualDishes: Sendable, Equatable {
    public let dishIds: [UUID]

    public init(dishIds: [UUID]) {
        self.dishIds = dishIds
    }
}
