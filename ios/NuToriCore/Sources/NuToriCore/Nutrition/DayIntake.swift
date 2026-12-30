public struct DayIntake: Hashable, Sendable {
    public let remainder: EatenAgainstGuide.Remainder
    public let addition: Addition?
    public let breakdown: Breakdown

    public init(food: DayFood, dailyGuide: DailyGuide?, adding dishes: [DishContents] = []) {
        let guide = dailyGuide?.energyKilocalories
        let eaten = food.eatenTotals
        let added = NutrientTotals(combining: dishes.map(\.totals))
        let sum = NutrientTotals(combining: [eaten, added])
        remainder = Self.remainder(of: eaten, guide: guide)
        addition =
            dishes.isEmpty
            ? nil
            : Addition(
                kilocalories: added[.energyKcal],
                remainder: Self.remainder(of: sum, guide: guide))
        breakdown =
            dailyGuide.map {
                .againstGuide(
                    Bar(eaten: eaten, guide: $0.energyKilocalories),
                    Macros(
                        eaten: eaten, added: added, sum: dishes.isEmpty ? nil : sum, guide: $0))
            } ?? .amounts(eaten: eaten, afterAdding: dishes.isEmpty ? nil : sum)
    }

    private static func remainder(of totals: NutrientTotals, guide: Int?)
        -> EatenAgainstGuide.Remainder
    {
        let eaten = totals[.energyKcal]
        return EatenAgainstGuide.Remainder(
            remaining: guide.flatMap {
                EatenAgainstGuide(eaten: eaten, guide: $0, of: .energyKcal).remaining
            },
            eaten: eaten, of: .energyKcal)
    }

    public struct Addition: Hashable, Sendable {
        public let kilocalories: NutrientAmount
        public let remainder: EatenAgainstGuide.Remainder
    }

    public enum Breakdown: Hashable, Sendable {
        case againstGuide(Bar, Macros)
        case amounts(eaten: NutrientTotals, afterAdding: NutrientTotals?)
    }

    public struct Bar: Hashable, Sendable {
        public let eaten: WidthFractions?
        public let guideFraction: Double?

        fileprivate init(eaten: NutrientTotals, guide: Int) {
            let scale = Scale(eaten: eaten[.energyKcal], guide: guide, of: .energyKcal)
            self.eaten = WidthFractions(of: eaten, width: scale.width)
            guideFraction = scale.guideFraction
        }
    }

    public struct Macros: Hashable, Sendable {
        public let protein: Macro
        public let fat: Macro
        public let carbohydrate: Macro
        public let unknownKilocalories: Double

        fileprivate init(
            eaten: NutrientTotals, added: NutrientTotals, sum: NutrientTotals?, guide: DailyGuide
        ) {
            func macro(_ nutrient: Nutrient, _ guide: Int) -> Macro {
                Macro(
                    eaten: eaten[nutrient], added: added[nutrient], sum: sum?[nutrient],
                    guide: guide, of: nutrient)
            }
            protein = macro(.proteinG, guide.proteinGrams)
            fat = macro(.fatG, guide.fatGrams)
            carbohydrate = macro(.carbohydrateG, guide.carbohydrateGrams)
            unknownKilocalories = (sum ?? eaten).unattributedKilocalories
        }
    }

    public struct Macro: Hashable, Sendable {
        public let remainder: EatenAgainstGuide.Remainder
        public let remainderAfterAdding: EatenAgainstGuide.Remainder?
        public let eatenFraction: Double
        public let addedFraction: Double
        public let guideFraction: Double?

        fileprivate init(
            eaten: NutrientAmount, added: NutrientAmount, sum: NutrientAmount?, guide: Int,
            of nutrient: Nutrient
        ) {
            let scale = Scale(eaten: sum ?? eaten, guide: guide, of: nutrient)
            remainder = EatenAgainstGuide(eaten: eaten, guide: guide, of: nutrient).remainder
            remainderAfterAdding = sum.map {
                EatenAgainstGuide(eaten: $0, guide: guide, of: nutrient).remainder
            }
            eatenFraction = scale.fraction(of: eaten)
            addedFraction = scale.fraction(of: added)
            guideFraction = scale.guideFraction
        }
    }

    private struct Scale {
        let width: Double
        let guideFraction: Double?

        init(eaten: NutrientAmount, guide: Int, of nutrient: Nutrient) {
            width = max(Double(guide), eaten.value ?? 0)
            guideFraction =
                EatenAgainstGuide(eaten: eaten, guide: guide, of: nutrient).exceedsGuide
                ? Double(guide) / width : nil
        }

        func fraction(of amount: NutrientAmount) -> Double {
            width > 0 ? (amount.value ?? 0) / width : 0
        }
    }

    public struct WidthFractions: Hashable, Sendable {
        public let protein: Double
        public let fat: Double
        public let carbohydrate: Double
        public let unknown: Double

        fileprivate init?(of totals: NutrientTotals, width: Double) {
            let unattributed = totals.unattributedKilocalories
            let shares = PFCShares(totals: totals)
            guard width > 0, let kilocalories = totals[.energyKcal].value,
                shares != nil || unattributed > 0
            else { return nil }
            let attributedLength = (kilocalories - unattributed) / width
            protein = (shares?.protein ?? 0) * attributedLength
            fat = (shares?.fat ?? 0) * attributedLength
            carbohydrate = (shares?.carbohydrate ?? 0) * attributedLength
            unknown = unattributed / width
        }
    }
}
