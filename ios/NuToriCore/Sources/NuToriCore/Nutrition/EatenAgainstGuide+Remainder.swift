extension EatenAgainstGuide {
    public struct Remainder: Codable, Hashable, Sendable {
        public let standing: GuideStanding?
        public let lead: String?
        public let number: String
        public let unit: String

        public init(standing: GuideStanding?, amount: Int, of nutrient: Nutrient) {
            self.init(standing: standing, amount: amount, isBound: false, of: nutrient)
        }

        init(eatenWithoutGuide eaten: NutrientAmount, of nutrient: Nutrient) {
            self.init(
                standing: nil, amount: eaten.rounded, isBound: eaten.isLowerBound, of: nutrient)
        }

        init(standing: GuideStanding?, amount: Int?, isBound: Bool, of nutrient: Nutrient) {
            self.standing = standing
            lead = amount.flatMap { _ in Self.lead(standing, of: nutrient) }
            number = NutritionText.number(
                amount.map { .exactly(Double($0)) } ?? .unknown, of: nutrient)
            let bound = standing == .below ? "以下" : "以上"
            unit = isBound ? "\(nutrient.unit) \(bound)" : nutrient.unit
        }

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            let lead = try container.decodeIfPresent(String.self, forKey: .lead)
            self.lead = lead
            number = try container.decode(String.self, forKey: .number)
            unit = try container.decode(String.self, forKey: .unit)
            standing =
                try container.decodeIfPresent(GuideStanding.self, forKey: .standing)
                ?? Self.standingBeforeStored(lead: lead)
        }

        public var text: String {
            [lead, number, unit].compactMap(\.self).joined(separator: " ")
        }

        private static func lead(_ standing: GuideStanding?, of nutrient: Nutrient) -> String? {
            switch standing {
            case .below: "あと"
            case .over: "超過"
            case .met where nutrient == .energyKcal: "目安どおり"
            case .met where nutrient == .proteinG: "届いた"
            case nil where nutrient == .energyKcal: "食べた"
            case .met, nil: nil
            }
        }

        private static func standingBeforeStored(lead: String?) -> GuideStanding? {
            switch lead {
            case "あと": .below
            case "超過": .over
            // swiftlint:disable:next no_default_in_switch - 前の版が書いた語は文字列で、目安と比べない日の語も来る
            default: nil
            }
        }
    }
}
