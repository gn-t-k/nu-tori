public enum DayFood: Hashable, Sendable {
    case noMeals
    case allPending
    case unavailable(pendingMealCount: Int)
    case figures(Figures)

    public struct Figures: Hashable, Sendable {
        public let totals: NutrientTotals
        public let shares: PFCShares?
        public let pendingMealCount: Int
    }

    public init(meals: [MealCard]) {
        if meals.isEmpty {
            self = .noMeals
            return
        }
        var estimatedTotals: [NutrientTotals] = []
        var pendingMealCount = 0
        var waitingWithoutFiguresCount = 0
        for meal in meals {
            switch meal.nutrition {
            case .estimated(let totals):
                estimatedTotals.append(totals)
                if meal.contents.hasWaitingDishes, totals[.energyKcal].value == nil {
                    waitingWithoutFiguresCount += 1
                }
            case .pending: pendingMealCount += 1
            case .noFood: break
            }
        }
        let totals = NutrientTotals(combining: estimatedTotals)
        if !estimatedTotals.isEmpty, totals[.energyKcal].value != nil {
            self = .figures(
                Figures(
                    totals: totals, shares: PFCShares(totals: totals),
                    pendingMealCount: pendingMealCount))
        } else if pendingMealCount + waitingWithoutFiguresCount == meals.count {
            self = .allPending
        } else {
            self = .unavailable(pendingMealCount: pendingMealCount + waitingWithoutFiguresCount)
        }
    }

    public var figures: Figures? {
        if case .figures(let figures) = self { figures } else { nil }
    }

    var hasCompleteKilocalories: Bool {
        guard let figures else { return false }
        return figures.pendingMealCount == 0 && !figures.totals[.energyKcal].isLowerBound
    }

    public var eatenKilocalories: NutrientAmount {
        eatenTotals[.energyKcal]
    }

    var eatenTotals: NutrientTotals {
        switch self {
        case .noMeals: .knownZero
        case .figures(let figures): figures.totals
        case .allPending, .unavailable: .unknown
        }
    }

    public var notes: [String] {
        switch self {
        case .noMeals:
            return []
        case .allPending:
            return [
                "この日の食事は、まだ料理と栄養を推定しているところです。推定が済むと、ここに kcal と P・F・C が出ます。"
            ]
        case .unavailable(let pendingMealCount):
            return [
                Self.pendingNote(pendingMealCount)
                    ?? "この日の食事からは、kcal と P・F・C を出せませんでした。"
            ]
        case .figures(let figures):
            return [Self.pendingNote(figures.pendingMealCount)].compactMap(\.self)
        }
    }

    private static func pendingNote(_ pendingMealCount: Int) -> String? {
        guard pendingMealCount > 0 else { return nil }
        return
            "まだ推定が済んでいない食事が\(pendingMealCount)つあります。推定が済むと、その食事の kcal と P・F・C も、この合計に足されます。"
    }
}
