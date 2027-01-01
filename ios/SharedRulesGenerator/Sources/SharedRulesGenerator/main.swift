import Foundation

let arguments = CommandLine.arguments
guard arguments.count == 3 else {
    FileHandle.standardError.write(
        Data("使い方: SharedRulesGenerator <shared のディレクトリ> <書き出す先のディレクトリ>\n".utf8))
    exit(2)
}
let shared = URL(filePath: arguments[1], directoryHint: .isDirectory)
let output = URL(filePath: arguments[2], directoryHint: .isDirectory)

try renderAcceptedRange(
    JSONDecoder().decode(
        [String: Bounds].self,
        from: Data(contentsOf: shared.appending(path: "accepted-ranges.json"))
    )
)
.write(to: output.appending(path: "AcceptedRange.swift"), atomically: true, encoding: .utf8)

try renderNutrient(
    JSONDecoder().decode(
        [String: NutrientItem].self,
        from: Data(contentsOf: shared.appending(path: "nutrients.json"))
    )
)
.write(to: output.appending(path: "Nutrient.swift"), atomically: true, encoding: .utf8)

try renderAcceptedDeadlineDays(
    JSONDecoder().decode(
        DayBounds.self,
        from: Data(contentsOf: shared.appending(path: "accepted-deadline-days.json"))
    )
)
.write(to: output.appending(path: "AcceptedDeadlineDays.swift"), atomically: true, encoding: .utf8)

try renderPaceRules(
    JSONDecoder().decode(
        PaceRules.self,
        from: Data(contentsOf: shared.appending(path: "pace.json"))
    )
)
.write(to: output.appending(path: "PaceRules.swift"), atomically: true, encoding: .utf8)

try renderDailyGuideBand(
    JSONDecoder().decode(
        DailyGuideBand.self,
        from: Data(contentsOf: shared.appending(path: "daily-guide-band.json"))
    )
)
.write(to: output.appending(path: "DailyGuideBand.swift"), atomically: true, encoding: .utf8)

private struct Bounds: Decodable {
    let lowerBound: LowerBound
    let maximum: Double?

    enum LowerBound {
        case unbounded
        case inclusive(Double)
        case exclusive(Double)
    }

    init(from decoder: any Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        maximum = try container.decodeIfPresent(Double.self, forKey: .maximum)
        switch try (
            container.decodeIfPresent(Double.self, forKey: .minimum),
            container.decodeIfPresent(Double.self, forKey: .exclusiveMinimum)
        ) {
        case (nil, nil): lowerBound = .unbounded
        case (let minimum?, nil): lowerBound = .inclusive(minimum)
        case (nil, let exclusiveMinimum?): lowerBound = .exclusive(exclusiveMinimum)
        case (.some, .some):
            throw DecodingError.dataCorruptedError(
                forKey: .exclusiveMinimum, in: container,
                debugDescription:
                    "minimum と exclusiveMinimum は片方だけ書く（両方を書くと、サーバーは両方を当て、端末は片方しか当てず、判定が食い違う）"
            )
        }
    }

    private enum CodingKeys: String, CodingKey {
        case minimum, exclusiveMinimum, maximum
    }
}

private struct NutrientItem: Decodable {
    let unit: String
}

private struct DayBounds: Decodable {
    let minimum: Int
    let maximum: Int
}

private func renderAcceptedRange(_ ranges: [String: Bounds]) -> String {
    let names = ranges.keys.sorted()
    let cases = names.map { "    case \($0)" }
    let boundsCases = names.map { name in
        let range = ranges[name]!
        let (lowerBound, includesLowerBound) =
            switch range.lowerBound {
            case .unbounded: ("-.infinity", true)
            case .inclusive(let minimum): ("\(minimum)", true)
            case .exclusive(let exclusiveMinimum): ("\(exclusiveMinimum)", false)
            }
        let upperBound = range.maximum.map { "\($0)" } ?? ".infinity"
        return """
                    case .\(name):
                        AcceptedBounds(
                            lowerBound: \(lowerBound), includesLowerBound: \(includesLowerBound), upperBound: \(upperBound))
            """
    }
    return """
        // shared/accepted-ranges.json から書き出した。直すときは JSON を直し、scripts/check ios --fix で書き出し直す

        public enum AcceptedRange {
        \(cases.joined(separator: "\n"))

            public var bounds: AcceptedBounds {
                switch self {
        \(boundsCases.joined(separator: "\n"))
                }
            }
        }

        /// 下限を含むかは範囲ごとに決まる。上限は含み、無い範囲では無限大
        public struct AcceptedBounds: Sendable {
            public let lowerBound: Double
            public let includesLowerBound: Bool
            public let upperBound: Double

            public func contains(_ value: Double) -> Bool {
                (includesLowerBound ? lowerBound <= value : lowerBound < value) && value <= upperBound
            }
        }

        """
}

private func renderNutrient(_ nutrients: [String: NutrientItem]) -> String {
    let names = nutrients.keys.sorted()
    let cases = names.map { "    case \(caseName(of: $0)) = \"\($0)\"" }
    let unitCases = names.map { name in
        "        case .\(caseName(of: name)): \"\(nutrients[name]!.unit)\""
    }
    return """
        // shared/nutrients.json から書き出した。直すときは JSON を直し、scripts/check ios --fix で書き出し直す

        /// 栄養の項目。rawValue は JSON のキー（サーバーの名前。単位を含む）
        public enum Nutrient: String, CaseIterable, Sendable, Hashable {
        \(cases.joined(separator: "\n"))

            /// 名前に含まれる単位の表記（`kcal`・`g`・`mg`・`µg`）
            public var unit: String {
                switch self {
        \(unitCases.joined(separator: "\n"))
                }
            }
        }

        """
}

private func renderAcceptedDeadlineDays(_ days: DayBounds) -> String {
    """
    // shared/accepted-deadline-days.json から書き出した。直すときは JSON を直し、scripts/check ios --fix で書き出し直す

    /// 期限として受け付ける、開始の日からの日数（両端を含む）
    public enum AcceptedDeadlineDays {
        public static let minimum = \(days.minimum)
        public static let maximum = \(days.maximum)
    }

    """
}

private struct PaceRules: Decodable {
    let windowDays: Int
    let minimumWeightRecordDayCount: Int
    let maintenanceBandKg: Double
}

private func renderPaceRules(_ rules: PaceRules) -> String {
    """
    // shared/pace.json から書き出した。直すときは JSON を直し、scripts/check ios --fix で書き出し直す

    /// ペースの判定の係数
    public enum PaceRules {
        /// 体重の傾向の動きを見る日数（判定する日を含む）。目標を立ててからこの日数たつまでは判定しない
        public static let windowDays = \(rules.windowDays)
        /// 言い切るのに要る、見る日数のうち体重記録のある日の数
        public static let minimumWeightRecordDayCount = \(rules.minimumWeightRecordDayCount)
        /// 維持で、体重の傾向が収まっていればよい目標体重からの幅（±）
        public static let maintenanceBandKilograms = \(rules.maintenanceBandKg)
    }

    """
}

private struct DailyGuideBand: Decodable {
    let bandPercent: Int
    let minimumEnergyKcal: Int
}

private func renderDailyGuideBand(_ band: DailyGuideBand) -> String {
    """
    // shared/daily-guide-band.json から書き出した。直すときは JSON を直し、scripts/check ios --fix で書き出し直す

    /// 食べた kcal を「目安どおり」とみなす、1日の目安のまわりの幅
    public enum DailyGuideBand {
        /// 1日の目安からの幅（±%、両端を含む）
        public static let percent = \(band.bandPercent)
        /// 1日の目安の下限。幅の下の端も、目安がこれより低い日を除いて、これを割らない
        public static let minimumEnergyKilocalories = \(band.minimumEnergyKcal)
    }

    """
}

private func caseName(of name: String) -> String {
    name.split(separator: "_").enumerated().map { index, word in
        index == 0 ? String(word) : word.prefix(1).uppercased() + word.dropFirst()
    }
    .joined()
}
