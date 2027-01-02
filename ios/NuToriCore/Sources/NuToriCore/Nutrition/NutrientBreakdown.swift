import Foundation

public struct NutrientBreakdown: Hashable, Sendable {
    public let groups: [Group]

    public init(_ totals: NutrientTotals) {
        groups = Self.layout.map { title, nutrients in
            Group(
                title: title,
                rows: nutrients.map { nutrient in
                    Row(nutrient: nutrient, amount: totals[nutrient])
                })
        }
    }

    var hasLowerBound: Bool { groups.flatMap(\.rows).contains { $0.amount.isLowerBound } }

    public var note: String? {
        let rows = groups.flatMap(\.rows)
        let sentences = [
            hasLowerBound ? Self.lowerBoundNote : nil,
            rows.contains(where: \.isUnknown) ? "「不明」は、どの材料も値が分からない栄養です。" : nil,
        ].compactMap(\.self)
        return sentences.isEmpty ? nil : sentences.joined()
    }

    static let lowerBoundNote = "「以上」は、一部の材料の値が分からず、分かる分だけを足した値です。"

    public struct Group: Hashable, Sendable {
        public let title: String
        public let rows: [Row]
    }

    public struct Row: Hashable, Sendable {
        public let nutrient: Nutrient
        public let amount: NutrientAmount

        public var name: String { nutrient.breakdownName }

        public var text: String {
            guard let value = amount.value else { return "不明" }
            let text = "\(Self.number(value, unit: nutrient.unit)) \(nutrient.unit)"
            return amount.isLowerBound ? "\(text) 以上" : text
        }

        public var isUnknown: Bool { amount == .unknown }

        var showsZero: Bool {
            amount.value.map { Self.number($0, unit: nutrient.unit) }
                == Self.number(0, unit: nutrient.unit)
        }

        static func number(_ value: Double, unit: String) -> String {
            let posix = Locale(identifier: "en_US_POSIX")
            switch unit {
            case "kcal":
                return String(format: "%.0f", locale: posix, value)
            case "g":
                return String(format: "%.1f", locale: posix, value)
            // swiftlint:disable:next no_default_in_switch - 単位は文字列で、kcal と g のほかは mg と µg の桁で書く
            default:
                if value == 0 { return "0" }
                if value >= 10 { return String(format: "%.0f", locale: posix, value) }
                if value >= 1 { return String(format: "%.1f", locale: posix, value) }
                var text = String(format: "%.2f", locale: posix, value)
                while text.hasSuffix("0") { text.removeLast() }
                return text.hasSuffix(".") ? String(text.dropLast()) : text
            }
        }
    }

    private static let layout: [(String, [Nutrient])] = [
        (
            "主な栄養",
            [.energyKcal, .proteinG, .fatG, .carbohydrateG, .fiberG, .saltEquivalentG]
        ),
        ("ミネラル", [.calciumMg, .ironMg, .zincMg, .potassiumMg, .magnesiumMg]),
        ("ビタミン", [.vitaminAUg, .vitaminB1Mg, .vitaminB2Mg, .vitaminCMg, .vitaminDUg]),
    ]
}

extension Nutrient {
    var breakdownName: String {
        switch self {
        case .energyKcal: "エネルギー"
        case .proteinG: "たんぱく質"
        case .fatG: "脂質"
        case .carbohydrateG: "炭水化物"
        case .fiberG: "食物繊維"
        case .saltEquivalentG: "食塩相当量"
        case .calciumMg: "カルシウム"
        case .ironMg: "鉄"
        case .zincMg: "亜鉛"
        case .potassiumMg: "カリウム"
        case .magnesiumMg: "マグネシウム"
        case .vitaminAUg: "ビタミンA"
        case .vitaminB1Mg: "ビタミンB1"
        case .vitaminB2Mg: "ビタミンB2"
        case .vitaminCMg: "ビタミンC"
        case .vitaminDUg: "ビタミンD"
        case .biotinUg, .cholesterolMg, .chromiumUg, .copperMg, .folateUg, .iodineUg,
            .manganeseMg, .molybdenumUg, .niacinMg, .pantothenicAcidMg, .phosphorusMg,
            .seleniumUg, .vitaminB12Ug, .vitaminB6Mg, .vitaminEMg, .vitaminKUg, .waterG:
            rawValue
        }
    }
}
