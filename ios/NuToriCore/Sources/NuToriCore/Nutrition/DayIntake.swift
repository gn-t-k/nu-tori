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
            guide.map {
                .bar(Bar(eaten: eaten, added: added, sum: sum[.energyKcal], guide: $0))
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
        case bar(Bar)
        case amounts(eaten: NutrientTotals, afterAdding: NutrientTotals?)
    }

    public struct Bar: Hashable, Sendable {
        public let eaten: WidthFractions?
        public let added: WidthFractions?
        public let guideFraction: Double?

        public var hasUnknown: Bool {
            [eaten, added].contains { ($0?.unknown ?? 0) > 0 }
        }

        fileprivate init(
            eaten: NutrientTotals, added: NutrientTotals, sum: NutrientAmount, guide: Int
        ) {
            let width = max(Double(guide), sum.value ?? 0)
            self.eaten = WidthFractions(of: eaten, width: width)
            self.added = WidthFractions(of: added, width: width)
            guideFraction =
                EatenAgainstGuide(eaten: sum, guide: guide, of: .energyKcal).exceedsGuide
                ? Double(guide) / width : nil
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
