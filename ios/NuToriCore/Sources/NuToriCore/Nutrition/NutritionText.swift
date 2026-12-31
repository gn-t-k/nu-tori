public import Foundation

// 量は数と単位の間を空ける（DESIGN.md）
public enum NutritionText {
    public static func amount(_ amount: NutrientAmount, of nutrient: Nutrient) -> String {
        guard let value = amount.value else { return "—" }
        let text = "\(wholeNumber(value)) \(nutrient.unit)"
        return amount.isLowerBound ? "\(text) 以上" : text
    }

    public static func kilocalories(_ kilocalories: Int) -> String {
        amount(.exactly(Double(kilocalories)), of: .energyKcal)
    }

    public static func amount(_ eaten: NutrientAmount, of nutrient: Nutrient, guide: Int)
        -> String
    {
        let number = eaten.value.map(wholeNumber) ?? "—"
        let eatenText = eaten.isLowerBound ? "\(number) 以上" : number
        return "\(eatenText) / \(wholeNumber(Double(guide))) \(nutrient.unit)"
    }

    public static func number(_ amount: NutrientAmount, of nutrient: Nutrient) -> String {
        amount.value.map(wholeNumber) ?? "—"
    }

    public static func unit(_ amount: NutrientAmount, of nutrient: Nutrient) -> String {
        amount.isLowerBound ? "\(nutrient.unit) 以上" : nutrient.unit
    }

    public static func quantity(_ quantity: Double, unit: String) -> String {
        let number = quantityNumber(quantity)
        let spaced = unit.first.map { $0.isASCII || $0 == "µ" } ?? false
        return spaced ? "\(number) \(unit)" : "\(number)\(unit)"
    }

    static func quantityNumber(_ quantity: Double) -> String {
        let tenths = Int((quantity * 10).rounded())
        return tenths % 10 == 0 ? "\(tenths / 10)" : "\(tenths / 10).\(abs(tenths % 10))"
    }

    public static func sourceLine(_ line: NutrientSourceLine) -> String {
        let entries = line.entries.map { entry in
            line.showsCounts ? "\(entry.kind.name) \(entry.count)" : entry.kind.name
        }
        return "栄養の出どころ: \(entries.joined(separator: "・"))"
    }

    public static func publishedSource(_ source: NutrientSource, in timeZone: TimeZone) -> String? {
        switch source {
        case .nutritionLabel:
            "パッケージの栄養成分表示"
        case .shopPublished(_, let publication):
            "\(publication.shop)の公表値（\(GoalText.monthDay(CalendarDay(containing: publication.checkedAt, in: timeZone)))に確認）"
        case .entered, .foodComposition, .estimated:
            nil
        }
    }

    private static func wholeNumber(_ value: Double) -> String {
        let rounded = Int(value.rounded())
        var digits = String(abs(rounded))
        var groups: [String] = []
        while digits.count > 3 {
            groups.insert(String(digits.suffix(3)), at: 0)
            digits.removeLast(3)
        }
        groups.insert(digits, at: 0)
        return (rounded < 0 ? "-" : "") + groups.joined(separator: ",")
    }
}

extension NutrientSource.Kind {
    fileprivate var name: String {
        switch self {
        case .published: "公表値"
        case .entered: "入力"
        case .foodComposition: "成分表"
        case .estimated: "推定"
        }
    }
}
