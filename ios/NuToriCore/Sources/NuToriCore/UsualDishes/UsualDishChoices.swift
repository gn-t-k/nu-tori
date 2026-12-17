import Foundation

// いつもの料理のシートの、名前で絞る欄と選んでいる料理（#1254 の「シート」）
public struct UsualDishChoices: Equatable, Sendable {
    public let candidates: [UsualDishCandidate]

    public var filterText = "" {
        didSet {
            if !trimmedFilter.isEmpty {
                hasFiltered = true
            }
        }
    }

    public init(candidates: [UsualDishCandidate]) {
        self.candidates = candidates
    }

    public var trimmedFilter: String {
        filterText.trimmingCharacters(in: .whitespaces)
    }

    public var shownCandidates: [UsualDishCandidate] {
        let filter = trimmedFilter
        guard !filter.isEmpty else {
            return Array(candidates.prefix(UsualDishCandidate.initiallyShownCount))
        }
        return candidates.filter {
            $0.dish.name.range(of: filter, options: [.caseInsensitive, .widthInsensitive]) != nil
        }
    }

    public var chosenCount: Int { chosenDishIds.count }

    public func isChosen(_ candidate: UsualDishCandidate) -> Bool {
        chosenDishIds.contains(candidate.dish.id)
    }

    public func canToggle(_ candidate: UsualDishCandidate) -> Bool {
        isChosen(candidate)
            || AcceptedRange.usualDishMealDishCount.bounds.contains(Double(chosenCount + 1))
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

    private var chosenDishIds: Set<UUID> = []
    private var hasFiltered = false
}
