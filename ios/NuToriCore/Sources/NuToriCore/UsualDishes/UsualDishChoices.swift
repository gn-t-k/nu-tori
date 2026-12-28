import Foundation

// いつもの料理のシートの、名前で絞る欄と選んでいる料理（#1254 の「シート」）
public struct UsualDishChoices: Sendable {
    public let candidates: [UsualDishCandidate]

    public var filterText = "" {
        didSet {
            if UsualDishFilter.word(in: filterText) != nil {
                hasFiltered = true
            }
        }
    }

    public init(candidates: [UsualDishCandidate], filter: UsualDishFilter) {
        self.candidates = candidates
        self.filter = filter
    }

    public var trimmedFilter: String {
        UsualDishFilter.word(in: filterText) ?? ""
    }

    public var shownCandidates: [UsualDishCandidate] {
        filter.shown(candidates, typed: filterText)
    }

    public var chosenCount: Int { chosenDishIds.count }

    public func isChosen(_ candidate: UsualDishCandidate) -> Bool {
        chosenDishIds.contains(candidate.dish.id)
    }

    public func canToggle(_ candidate: UsualDishCandidate) -> Bool {
        isChosen(candidate) || UsualDishSelection.canAdd(1, to: chosenCount)
    }

    public mutating func toggle(_ candidate: UsualDishCandidate) {
        guard canToggle(candidate) else { return }
        if isChosen(candidate) {
            chosenDishIds.remove(candidate.dish.id)
        } else {
            chosenDishIds.insert(candidate.dish.id)
        }
    }

    public var selection: UsualDishSelection? {
        let chosen = candidates.filter(isChosen)
        guard !chosen.isEmpty else { return nil }
        return UsualDishSelection(candidates: chosen, filtered: hasFiltered)
    }

    private let filter: UsualDishFilter
    private var chosenDishIds: Set<UUID> = []
    private var hasFiltered = false
}
