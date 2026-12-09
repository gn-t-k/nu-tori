import NuToriAPI
import NuToriCore

enum GoalSetupDifficultyText {
    static func paceName(_ pace: GoalProposals.Pace) -> String {
        switch pace {
        case .gentle: "ゆるめ"
        case .standard: "標準"
        case .hard: "ハード"
        }
    }

    static func difference(_ kilocalories: Int) -> String {
        guard kilocalories != 0 else { return "推定消費カロリーと同じ" }
        let side = kilocalories < 0 ? "少ない" : "多い"
        return "推定消費カロリーより \(NutritionText.kilocalories(abs(kilocalories))) \(side)"
    }

    static func signedDifference(_ kilocalories: Int) -> String {
        let sign = kilocalories < 0 ? "−" : kilocalories > 0 ? "+" : "±"
        return sign + NutritionText.kilocalories(abs(kilocalories))
    }
}
