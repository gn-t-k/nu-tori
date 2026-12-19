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
        guard let remaining else {
            return Remainder(lead: nil, number: "—", unit: nutrient.unit)
        }
        let isOver = remaining < 0
        let number = NutritionText.number(.exactly(Double(abs(remaining))), of: nutrient)
        let bound = eaten.isLowerBound ? (isOver ? " 以上" : " 以下") : ""
        return Remainder(
            lead: isOver ? "超過" : "あと", number: number, unit: nutrient.unit + bound)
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

    public struct Remainder: Hashable, Sendable {
        public let lead: String?
        public let number: String
        public let unit: String

        public init(lead: String?, number: String, unit: String) {
            self.lead = lead
            self.number = number
            self.unit = unit
        }
    }
}
