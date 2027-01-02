public import NuToriAPI

public struct DayAgainstGuide: Hashable, Sendable {
    public let energy: EatenAgainstGuide
    public let protein: EatenAgainstGuide
    public let fat: EatenAgainstGuide
    public let carbohydrate: EatenAgainstGuide

    public init(eaten: NutrientTotals, guide: DailyGuidePlan) {
        let energy = EatenAgainstGuide(
            eaten: eaten[.energyKcal], guide: guide.energyKilocalories, of: .energyKcal
        ) { eaten, guide in
            GuideStanding(
                kilocalories: eaten, guide: guide, bandPercent: DailyGuideBand.percent,
                minimum: DailyGuideBand.minimumEnergyKilocalories)
        }
        let followingEnergy = { (eaten: Int, guide: Int) -> GuideStanding in
            if eaten < guide { return .below }
            return eaten > guide && energy.standing == .over ? .over : .met
        }
        self.energy = energy
        protein = EatenAgainstGuide(
            eaten: eaten[.proteinG], guide: guide.proteinGrams, of: .proteinG
        ) { eaten, guide in eaten < guide ? .below : .met }
        fat = EatenAgainstGuide(
            eaten: eaten[.fatG], guide: guide.fatGrams, of: .fatG, judge: followingEnergy)
        carbohydrate = EatenAgainstGuide(
            eaten: eaten[.carbohydrateG], guide: guide.carbohydrateGrams, of: .carbohydrateG,
            judge: followingEnergy)
    }
}

public struct EatenAgainstGuide: Hashable, Sendable {
    public let eaten: NutrientAmount
    public let guide: Int
    public let nutrient: Nutrient
    public let standing: GuideStanding?

    fileprivate init(
        eaten: NutrientAmount, guide: Int, of nutrient: Nutrient,
        judge: (_ eaten: Int, _ guide: Int) -> GuideStanding
    ) {
        self.eaten = eaten
        self.guide = guide
        self.nutrient = nutrient
        standing = eaten.rounded.map { judge($0, guide) }
    }

    public var remainder: Remainder {
        let shown = eaten.rounded.map { rounded in
            switch standing {
            case .below: guide - rounded
            case .over: rounded - guide
            case .met, nil: rounded
            }
        }
        return Remainder(
            standing: standing, amount: shown, isBound: eaten.isLowerBound, of: nutrient)
    }

    public var filledFraction: Double {
        guard guide > 0, let value = eaten.value else { return 0 }
        return min(value / Double(guide), 1)
    }
}
