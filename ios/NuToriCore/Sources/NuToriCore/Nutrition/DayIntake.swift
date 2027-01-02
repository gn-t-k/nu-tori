public import NuToriAPI

public struct DayIntake: Hashable, Sendable {
    public let remainder: EatenAgainstGuide.Remainder
    public let addition: Addition?
    public let breakdown: Breakdown

    public init(food: DayFood, dailyGuide: DailyGuidePlan?, adding dishes: [DishContents] = []) {
        let eaten = food.eatenTotals
        let added = NutrientTotals(combining: dishes.map(\.totals))
        let sum = dishes.isEmpty ? nil : NutrientTotals(combining: [eaten, added])
        let eatenAgainstGuide = dailyGuide.map { DayAgainstGuide(eaten: eaten, guide: $0) }
        let sumAgainstGuide = dailyGuide.flatMap { guide in
            sum.map { DayAgainstGuide(eaten: $0, guide: guide) }
        }
        remainder = Self.remainder(of: eaten, againstGuide: eatenAgainstGuide)
        addition = sum.map {
            Addition(
                kilocalories: added[.energyKcal],
                remainder: Self.remainder(of: $0, againstGuide: sumAgainstGuide))
        }
        breakdown =
            eatenAgainstGuide.map {
                .againstGuide(
                    Bar(eaten: eaten, energy: $0.energy),
                    Macros(
                        eaten: $0, added: added, sum: sumAgainstGuide,
                        unknownKilocalories: (sum ?? eaten).unattributedKilocalories))
            } ?? .amounts(eaten: eaten, afterAdding: sum)
    }

    private static func remainder(of totals: NutrientTotals, againstGuide: DayAgainstGuide?)
        -> EatenAgainstGuide.Remainder
    {
        againstGuide?.energy.remainder
            ?? EatenAgainstGuide.Remainder(
                eatenWithoutGuide: totals[.energyKcal], of: .energyKcal)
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

        fileprivate init(eaten: NutrientTotals, energy: EatenAgainstGuide) {
            let scale = Scale(energy)
            self.eaten = WidthFractions(of: eaten, width: scale.width)
            guideFraction = energy.standing == .over ? scale.guideFraction : nil
        }
    }

    public struct Macros: Hashable, Sendable {
        public let protein: Macro
        public let fat: Macro
        public let carbohydrate: Macro
        public let unknownKilocalories: Double

        fileprivate init(
            eaten: DayAgainstGuide, added: NutrientTotals, sum: DayAgainstGuide?,
            unknownKilocalories: Double
        ) {
            protein = Macro(eaten: eaten.protein, added: added[.proteinG], sum: sum?.protein)
            fat = Macro(eaten: eaten.fat, added: added[.fatG], sum: sum?.fat)
            carbohydrate = Macro(
                eaten: eaten.carbohydrate, added: added[.carbohydrateG], sum: sum?.carbohydrate)
            self.unknownKilocalories = unknownKilocalories
        }
    }

    public struct Macro: Hashable, Sendable {
        public let remainder: EatenAgainstGuide.Remainder
        public let remainderAfterAdding: EatenAgainstGuide.Remainder?
        public let eatenFraction: Double
        public let addedFraction: Double
        public let guideFraction: Double?

        fileprivate init(
            eaten: EatenAgainstGuide, added: NutrientAmount, sum: EatenAgainstGuide?
        ) {
            let scale = Scale(sum ?? eaten)
            remainder = eaten.remainder
            remainderAfterAdding = sum?.remainder
            eatenFraction = scale.fraction(of: eaten.eaten)
            addedFraction = scale.fraction(of: added)
            guideFraction = scale.guideFraction
        }
    }

    private struct Scale {
        let width: Double
        let guideFraction: Double?

        init(_ againstGuide: EatenAgainstGuide) {
            let guide = againstGuide.guide
            width = max(Double(guide), againstGuide.eaten.value ?? 0)
            let isGuideInside = guide > 0 && (againstGuide.eaten.rounded ?? 0) > guide
            guideFraction = isGuideInside ? Double(guide) / width : nil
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
