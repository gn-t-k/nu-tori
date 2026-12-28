public struct DayIntake: Hashable, Sendable {
    public let remainder: EatenAgainstGuide.Remainder
    public let addition: Addition?
    public let bar: Bar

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
        bar = Bar(eaten: eaten, added: added, sum: sum[.energyKcal], guide: guide)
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

    public struct Bar: Hashable, Sendable {
        public let eaten: WidthFractions?
        public let added: WidthFractions?
        public let guideFraction: Double?

        fileprivate init(
            eaten: NutrientTotals, added: NutrientTotals, sum: NutrientAmount, guide: Int?
        ) {
            let width = max(guide.map(Double.init) ?? 0, sum.value ?? 0)
            self.eaten = WidthFractions(of: eaten, width: width)
            self.added = WidthFractions(of: added, width: width)
            guideFraction = guide.flatMap {
                EatenAgainstGuide(eaten: sum, guide: $0, of: .energyKcal).exceedsGuide
                    ? Double($0) / width : nil
            }
        }
    }

    public struct WidthFractions: Hashable, Sendable {
        public let protein: Double
        public let fat: Double
        public let carbohydrate: Double

        fileprivate init?(of totals: NutrientTotals, width: Double) {
            guard width > 0, let kilocalories = totals[.energyKcal].value,
                let shares = PFCShares(totals: totals)
            else { return nil }
            let length = kilocalories / width
            protein = shares.protein * length
            fat = shares.fat * length
            carbohydrate = shares.carbohydrate * length
        }
    }
}
