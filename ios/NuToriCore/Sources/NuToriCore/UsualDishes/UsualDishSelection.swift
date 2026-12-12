// シートで選んだ料理と、観測に送るシートの使われ方
public struct UsualDishSelection: Hashable, Sendable {
    // シートの並びの順
    public let candidates: [UsualDishCandidate]
    public let filtered: Bool

    public init(candidates: [UsualDishCandidate], filtered: Bool) {
        self.candidates = candidates.sorted { $0.rank < $1.rank }
        self.filtered = filtered
    }

    var outsideInitiallyShownCount: Int {
        candidates.count { $0.rank >= UsualDishCandidate.initiallyShownCount }
    }
}
