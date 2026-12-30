public struct PFCShares: Hashable, Sendable {
    public let protein: Double
    public let fat: Double
    public let carbohydrate: Double

    public init(protein: Double, fat: Double, carbohydrate: Double) {
        self.protein = protein
        self.fat = fat
        self.carbohydrate = carbohydrate
    }

    init?(totals: NutrientTotals) {
        let kilocalories = PFCKilocalories { totals[$0].value }
        let sum = kilocalories.sum
        guard sum > 0 else { return nil }
        self.init(
            protein: kilocalories.protein / sum, fat: kilocalories.fat / sum,
            carbohydrate: kilocalories.carbohydrate / sum)
    }
}
