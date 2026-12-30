struct PFCKilocalories {
    let protein: Double
    let fat: Double
    let carbohydrate: Double

    var sum: Double { protein + fat + carbohydrate }

    init(grams: (Nutrient) -> Double?) {
        protein = max(grams(.proteinG) ?? 0, 0) * 4
        fat = max(grams(.fatG) ?? 0, 0) * 9
        carbohydrate = max(grams(.carbohydrateG) ?? 0, 0) * 4
    }
}
