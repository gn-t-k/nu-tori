import NuToriAPI

public struct TwoWeekAverage: Hashable, Sendable {
    public let dayCount: Int
    public let kilocalories: String
    public let comparison: String?
    public let protein: Macro
    public let fat: Macro
    public let carbohydrate: Macro
    public let fiber: Row
    public let micronutrients: Micronutrients

    init(days: [Day]) {
        let intake = TwoWeekIntake(days: days)
        let guides = days.compactMap(\.guide)
        func guide(_ value: (DailyGuidePlan) -> Int) -> Int? {
            guides.count == days.count
                ? Int((Double(guides.map(value).reduce(0, +)) / Double(guides.count)).rounded())
                : nil
        }
        let energy = Int((intake.average(of: .energyKcal).value ?? 0).rounded())
        dayCount = days.count
        kilocalories = NutritionText.kilocalories(energy)
        comparison = guide(\.energyKilocalories).map { Self.comparison(energy, guide: $0) }
        protein = Macro(intake, .proteinG, guide: guide(\.proteinGrams))
        fat = Macro(intake, .fatG, guide: guide(\.fatGrams))
        carbohydrate = Macro(intake, .carbohydrateG, guide: guide(\.carbohydrateGrams))
        fiber = Row(intake, .fiberG)
        micronutrients = Micronutrients(intake)
    }

    struct Day {
        let meals: [MealCard]
        let guide: DailyGuidePlan?

        init?(meals: [MealCard], guide: DailyGuidePlan?) {
            let totals = NutrientTotals(combining: meals.map(\.contents.totals))
            let isKnown = [Nutrient.energyKcal, .proteinG, .fatG, .carbohydrateG].allSatisfy {
                if case .exactly = totals[$0] { true } else { false }
            }
            let isEstimated = meals.allSatisfy { card in
                card.state.isSettled
                    && card.contents.dishes.allSatisfy {
                        $0.progress == .settled && !$0.ingredients.isEmpty
                    }
            }
            guard isKnown, isEstimated else { return nil }
            self.meals = meals
            self.guide = guide
        }
    }

    public struct Macro: Hashable, Sendable {
        public let text: String
        public let filledFraction: Double?

        fileprivate init(_ intake: TwoWeekIntake, _ nutrient: Nutrient, guide: Int?) {
            let average = intake.average(of: nutrient)
            text =
                guide.map { NutritionText.amount(average, of: nutrient, guide: $0) }
                ?? NutritionText.amount(average, of: nutrient)
            filledFraction = guide.map {
                $0 > 0 ? min((average.value ?? 0) / Double($0), 1) : 0
            }
        }
    }

    public struct Row: Hashable, Sendable {
        public let nutrient: Nutrient
        public let name: String
        public let text: String
        public let isUnknown: Bool
        public let reference: AdultReferenceIntake?
        public let topDishes: [TopDish]
        let isLowerBound: Bool

        fileprivate init(_ intake: TwoWeekIntake, _ nutrient: Nutrient) {
            let isKnownEnough = intake.isKnownEnough { $0.amount(of: nutrient) != nil }
            let row = NutrientBreakdown.Row(
                nutrient: nutrient, amount: isKnownEnough ? intake.average(of: nutrient) : .unknown)
            self.nutrient = nutrient
            name = row.name
            text = row.text
            isUnknown = row.isUnknown
            isLowerBound = row.amount.isLowerBound
            reference = AdultReferenceIntake.ofNutrients[nutrient]
            topDishes = isKnownEnough ? intake.topDishes(for: nutrient) : []
        }
    }

    public struct TopDish: Hashable, Sendable {
        public let name: String
        public let text: String
    }

    public struct Micronutrients: Hashable, Sendable {
        public let fiberAndSalt: [Row]
        public let minerals: [Row]
        public let vitamins: [Row]
        public let foods: [FoodRow]
        public let note: String?

        fileprivate init(_ intake: TwoWeekIntake) {
            func rows(_ nutrients: [Nutrient]) -> [Row] {
                nutrients.map { Row(intake, $0) }
            }
            fiberAndSalt = rows([.fiberG, .saltEquivalentG])
            minerals = rows([.calciumMg, .ironMg, .zincMg, .magnesiumMg])
            vitamins = rows([.vitaminAUg, .vitaminB1Mg, .vitaminB2Mg, .vitaminCMg])
            foods = intake.foodRows
            let hasLowerBound =
                (fiberAndSalt + minerals + vitamins).contains(where: \.isLowerBound)
                || foods.contains(where: \.isLowerBound)
            let hasUnknown =
                (fiberAndSalt + minerals + vitamins).contains(where: \.isUnknown)
                || foods.contains(where: \.isUnknown)
            let sentences = [
                hasLowerBound ? NutrientBreakdown.lowerBoundNote : nil,
                hasUnknown ? "「不明」は、値の分からない材料が多く、量を出せないものです。" : nil,
            ].compactMap(\.self)
            note = sentences.isEmpty ? nil : sentences.joined()
        }

        public var hasKnownAmounts: Bool {
            !(minerals + vitamins).allSatisfy(\.isUnknown)
        }
    }

    public struct FoodRow: Hashable, Sendable {
        public let name: String
        public let text: String
        public let isUnknown: Bool
        let isLowerBound: Bool
    }

    private static let bandPercent = 5

    private static func comparison(_ average: Int, guide: Int) -> String {
        let difference = NutritionText.kilocalories(abs(average - guide))
        return
            switch GuideStanding(
                kilocalories: average, guide: guide, bandPercent: bandPercent, minimum: 0)
        {
        case .below: "目安より \(difference) 少ない"
        case .met: "目安どおり"
        case .over: "目安より \(difference) 多い"
        }
    }
}
