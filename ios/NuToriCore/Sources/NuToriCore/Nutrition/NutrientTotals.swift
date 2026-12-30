// kcal は材料の kcal の和で P・F・C から出し直さない（ADR-0016。両側の決めごとは `docs/agents/shared-rules.md` の「栄養の合計」）
public struct NutrientTotals: Hashable, Sendable {
    let unattributedKilocalories: Double

    public init(ingredients: [Ingredient]) {
        entries = Dictionary(
            uniqueKeysWithValues: Nutrient.allCases.map { nutrient in
                var entry = Entry()
                for ingredient in ingredients {
                    if let amount = ingredient.amount(of: nutrient) {
                        entry.sum += amount
                        entry.hasKnown = true
                    } else {
                        entry.hasUnknown = true
                    }
                }
                return (nutrient, entry)
            })
        unattributedKilocalories = ingredients.reduce(0) { $0 + $1.unattributedKilocalories }
    }

    public init(combining totals: [NutrientTotals]) {
        entries = Dictionary(
            uniqueKeysWithValues: Nutrient.allCases.map { nutrient in
                var entry = Entry()
                for total in totals {
                    let other = total.entry(of: nutrient)
                    entry.sum += other.sum
                    entry.hasKnown = entry.hasKnown || other.hasKnown
                    entry.hasUnknown = entry.hasUnknown || other.hasUnknown
                }
                return (nutrient, entry)
            })
        unattributedKilocalories = totals.reduce(0) { $0 + $1.unattributedKilocalories }
    }

    static let knownZero = NutrientTotals(
        entries: Dictionary(
            uniqueKeysWithValues: Nutrient.allCases.map {
                ($0, Entry(sum: 0, hasKnown: true, hasUnknown: false))
            }), unattributedKilocalories: 0)

    static let unknown = NutrientTotals(ingredients: []).markingIncomplete()

    func markingIncomplete() -> NutrientTotals {
        NutrientTotals(
            entries: Dictionary(
                uniqueKeysWithValues: Nutrient.allCases.map { nutrient in
                    var entry = entry(of: nutrient)
                    entry.hasUnknown = true
                    return (nutrient, entry)
                }), unattributedKilocalories: unattributedKilocalories)
    }

    private init(entries: [Nutrient: Entry], unattributedKilocalories: Double) {
        self.entries = entries
        self.unattributedKilocalories = unattributedKilocalories
    }

    public subscript(nutrient: Nutrient) -> NutrientAmount {
        let entry = entry(of: nutrient)
        switch (entry.hasKnown, entry.hasUnknown) {
        case (false, true): return .unknown
        case (_, true): return .atLeast(entry.sum)
        case (_, false): return .exactly(entry.sum)
        }
    }

    private struct Entry: Hashable, Sendable {
        var sum = 0.0
        var hasKnown = false
        var hasUnknown = false
    }

    private let entries: [Nutrient: Entry]

    private func entry(of nutrient: Nutrient) -> Entry {
        entries[nutrient] ?? Entry()
    }
}

extension Ingredient {
    fileprivate var unattributedKilocalories: Double {
        let macros: [Nutrient] = [.proteinG, .fatG, .carbohydrateG]
        guard let kilocalories = amount(of: .energyKcal),
            macros.contains(where: { amount(of: $0) == nil })
        else { return 0 }
        return max(kilocalories - PFCKilocalories(grams: amount(of:)).sum, 0)
    }
}
