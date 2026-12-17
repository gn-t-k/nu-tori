import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedUsualDishes {
    @Attribute(.unique) var singletonKey: String
    var dishIds: [UUID]

    init(_ usualDishes: UsualDishes) {
        singletonKey = Self.onlyKey
        dishIds = []
        apply(usualDishes)
    }

    func apply(_ usualDishes: UsualDishes) {
        dishIds = usualDishes.dishIds
    }

    func usualDishes() -> UsualDishes {
        UsualDishes(dishIds: dishIds)
    }

    static let onlyKey = "usual-dishes"
}
