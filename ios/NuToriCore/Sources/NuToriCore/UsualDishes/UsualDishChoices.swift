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

    private var chosenDishIds: Set<UUID> = []

    public init(candidates: [UsualDishCandidate]) {
        self.candidates = candidates
    }

    // 欄が空のあいだは上から 20 件。打つと、持っている候補全部から、名前に打った文字を含むものを並びの順に出す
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

    // 1回に記録できる品数（受け付ける値の範囲）を選んだら、選んだ料理を外すことだけができる
    public func canToggle(_ candidate: UsualDishCandidate) -> Bool {
        isChosen(candidate) || Double(chosenCount + 1) <= Self.maxChosenCount
    }

    public mutating func toggle(_ candidate: UsualDishCandidate) {
        guard canToggle(candidate) else { return }
        if isChosen(candidate) {
            chosenDishIds.remove(candidate.dish.id)
        } else {
            chosenDishIds.insert(candidate.dish.id)
        }
    }

    // 何も選んでいないあいだは nil
    public var selection: UsualDishSelection? {
        let chosen = candidates.filter(isChosen)
        guard !chosen.isEmpty else { return nil }
        return UsualDishSelection(candidates: chosen, filtered: hasFiltered)
    }

    private var hasFiltered = false

    private var trimmedFilter: String {
        filterText.trimmingCharacters(in: .whitespaces)
    }

    private static let maxChosenCount = AcceptedRange.usualDishMealDishCount.bounds.upperBound
}
