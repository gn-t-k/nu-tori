import NuToriCore
import SwiftUI

struct PFCAmountsView: View {
    let eaten: NutrientTotals
    let afterAdding: NutrientTotals?

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 16) { amounts }
                .lineLimit(1)
            VStack(alignment: .leading, spacing: 4) { amounts }
        }
        .font(.footnote)
        .foregroundStyle(.secondary)
        .monospacedDigit()
        .contentTransition(.numericText())
        .accessibilityHidden(true)
    }

    private var amounts: some View {
        ForEach(PFC.allCases, id: \.self) { pfc in
            HStack(spacing: 4) {
                pfc.key
                Text("\(pfc.letter) \(amount(of: pfc.nutrient))")
            }
        }
    }

    private func amount(of nutrient: Nutrient) -> String {
        let before = eaten[nutrient]
        guard let after = afterAdding?[nutrient] else {
            return NutritionText.amount(before, of: nutrient)
        }
        return
            "\(NutritionText.number(before, of: nutrient)) → \(NutritionText.amount(after, of: nutrient))"
    }
}

extension NutrientTotals {
    var spokenPFC: String {
        PFC.allCases.map {
            "\($0.name) \(NutritionText.amount(self[$0.nutrient], of: $0.nutrient))"
        }
        .joined(separator: "、")
    }
}
