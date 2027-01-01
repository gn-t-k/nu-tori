public struct EatenAgainstGuide: Hashable, Sendable {
    public let eaten: NutrientAmount
    public let guide: Int
    public let nutrient: Nutrient

    public init(eaten: NutrientAmount, guide: Int, of nutrient: Nutrient) {
        self.eaten = eaten
        self.guide = guide
        self.nutrient = nutrient
    }

    public var remaining: Int? {
        rounded.map { guide - $0 }
    }

    public var remainder: Remainder {
        Remainder(remaining: remaining, eaten: eaten, of: nutrient)
    }

    public var filledFraction: Double {
        guard guide > 0, let value = eaten.value else { return 0 }
        return min(value / Double(guide), 1)
    }

    public var exceedsGuide: Bool {
        guard guide > 0, let rounded else { return false }
        return rounded > guide
    }

    private var rounded: Int? {
        eaten.value.map { Int($0.rounded()) }
    }

    public struct Remainder: Codable, Hashable, Sendable {
        public let lead: String?
        public let number: String
        public let unit: String

        public init(lead: String?, number: String, unit: String) {
            self.lead = lead
            self.number = number
            self.unit = unit
        }

        init(remaining: Int?, eaten: NutrientAmount, of nutrient: Nutrient) {
            guard let remaining else {
                self.init(
                    lead: eaten.value.map { _ in "食べた" },
                    number: NutritionText.number(eaten, of: nutrient),
                    unit: NutritionText.unit(eaten, of: nutrient))
                return
            }
            let isOver = remaining < 0
            let bound = eaten.isLowerBound ? (isOver ? " 以上" : " 以下") : ""
            self.init(
                lead: isOver ? "超過" : "あと",
                number: NutritionText.number(.exactly(Double(abs(remaining))), of: nutrient),
                unit: nutrient.unit + bound)
        }
    }
}
