public protocol NutritionHealthExport: Sendable {
    func exportNutrition() async throws
}
