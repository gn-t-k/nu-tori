import Foundation

public struct UsualDishSelection: Hashable, Sendable {
    public let candidates: [UsualDishCandidate]
    public let filtered: Bool
    public let repeated: [DishContents]

    public init(
        candidates: [UsualDishCandidate], filtered: Bool, repeated: [DishContents] = []
    ) {
        self.candidates = candidates.sorted {
            $0.positionAmongCandidates < $1.positionAmongCandidates
        }
        self.filtered = filtered
        self.repeated = repeated
    }

    static func canAdd(_ addedCount: Int, to dishCount: Int) -> Bool {
        AcceptedRange.usualDishMealDishCount.bounds.contains(Double(dishCount + addedCount))
    }

    var sourceDishIds: [UUID] { repeated.map(\.dish.id) + candidates.map(\.dish.id) }

    var outsideInitiallyShownCount: Int {
        candidates.count { $0.positionAmongCandidates >= UsualDishCandidate.initiallyShownCount }
    }
}
