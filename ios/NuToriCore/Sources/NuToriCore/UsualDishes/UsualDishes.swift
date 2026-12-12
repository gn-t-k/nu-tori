public import Foundation

public struct UsualDishes: Hashable, Sendable {
    public let dishIds: [UUID]

    public init(dishIds: [UUID]) {
        self.dishIds = dishIds
    }
}
