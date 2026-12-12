public struct UsualDishSelection: Hashable, Sendable {
    public let candidates: [UsualDishCandidate]
    public let filtered: Bool

    public init(candidates: [UsualDishCandidate], filtered: Bool) {
        self.candidates = candidates.sorted {
            $0.positionAmongCandidates < $1.positionAmongCandidates
        }
        self.filtered = filtered
    }

    var outsideInitiallyShownCount: Int {
        candidates.count { $0.positionAmongCandidates >= UsualDishCandidate.initiallyShownCount }
    }
}
