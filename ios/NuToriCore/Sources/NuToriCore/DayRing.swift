public struct DayRing: Hashable, Sendable {
    public let hasWeightRecord: Bool
    public let food: DayFood
    public let dailyGuide: DailyGuide?

    public init(hasWeightRecord: Bool, food: DayFood, dailyGuide: DailyGuide?) {
        self.hasWeightRecord = hasWeightRecord
        self.food = food
        self.dailyGuide = dailyGuide
    }

    public init(hasWeightRecord: Bool) {
        self.init(hasWeightRecord: hasWeightRecord, food: .noMeals, dailyGuide: nil)
    }

    public var shares: PFCShares? {
        food.figures?.shares
    }

    /// 目安と比べる日は食べた kcal の分だけ進み、比べない日は P・F・C の割合で一周する（DESIGN.md の「1日の丸」）
    public var arcs: Arcs? {
        guard let shares else { return nil }
        let filled = eatenFractionOfGuide.map { min($0, 1) } ?? 1
        return Arcs(
            protein: shares.protein * filled, fat: shares.fat * filled,
            carbohydrate: shares.carbohydrate * filled)
    }

    public var exceedsDailyGuide: Bool {
        (eatenFractionOfGuide ?? 0) > 1
    }

    private var eatenFractionOfGuide: Double? {
        guard let dailyGuide, dailyGuide.energyKilocalories > 0,
            let eaten = food.figures?.totals[.energyKcal].value
        else { return nil }
        return eaten / Double(dailyGuide.energyKilocalories)
    }

    public struct Arcs: Hashable, Sendable {
        public let protein: Double
        public let fat: Double
        public let carbohydrate: Double

        public init(protein: Double, fat: Double, carbohydrate: Double) {
            self.protein = protein
            self.fat = fat
            self.carbohydrate = carbohydrate
        }
    }

    public var hasRecordedFood: Bool {
        shares != nil
    }
}
