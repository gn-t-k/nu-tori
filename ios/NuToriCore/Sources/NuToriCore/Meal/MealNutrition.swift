public enum MealNutrition: Hashable, Sendable {
    case pending
    case noFood
    case estimated(NutrientTotals)
}
