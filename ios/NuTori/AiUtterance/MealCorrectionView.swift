import NuToriCore
import SwiftUI

struct MealCorrectionView: View {
    let offer: MealCorrectionOffer
    let apply: () async -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            ForEach(Array(offer.lines.enumerated()), id: \.offset) { _, line in
                lineView(line)
            }
            if offer.isApplied {
                Text("直しました")
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("meal-correction-applied")
                    .transition(.opacity)
            } else {
                applyButton
                    .transition(.opacity)
            }
        }
        .font(.subheadline)
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .animation(TimelineMotion.animation, value: offer.isApplied)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("meal-correction")
    }

    @State private var isApplying = false

    private func lineView(_ line: MealCorrectionOffer.Line) -> some View {
        let isOnlyThisApplied = line.isApplied && !offer.isApplied && !isApplying
        return VStack(alignment: .leading, spacing: 2) {
            if let dishName = line.dishNameOfIngredient {
                Text(dishName)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
            Text(line.text)
                .monospacedDigit()
            if isOnlyThisApplied {
                Text("直しました")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
        }
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(line.spokenText)
        .accessibilityValue(isOnlyThisApplied ? "直しました" : "")
        .accessibilityIdentifier("meal-correction-line")
    }

    private var applyButton: some View {
        Button {
            isApplying = true
            Task {
                await apply()
                isApplying = false
            }
        } label: {
            Text("直す")
                .frame(maxWidth: .infinity)
        }
        .buttonStyle(.borderedProminent)
        .controlSize(.large)
        .disabled(isApplying)
        .accessibilityIdentifier("meal-correction-apply")
    }
}
