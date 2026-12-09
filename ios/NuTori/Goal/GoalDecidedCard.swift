import NuToriCore
import SwiftUI

struct GoalDecidedCard: View {
    let goal: Goal
    let dailyGuide: DailyGuide?

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("目標を決めました")
                .font(.subheadline.weight(.semibold))
            Text(
                "\(Text(GoalDirectionText.name(goal.direction)).fontWeight(.semibold))　\(goalLine)"
            )
            .font(.subheadline)
            .monospacedDigit()
            .accessibilityIdentifier("goal-decided-goal")
            if let dailyGuide {
                Text(
                    "1日の目安 \(Text(NutritionText.kilocalories(dailyGuide.energyKilocalories)).fontWeight(.semibold))"
                )
                .font(.subheadline)
                .monospacedDigit()
                .accessibilityIdentifier("goal-decided-daily-guide")
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 14) { pfcGuides(dailyGuide) }
                    VStack(alignment: .leading, spacing: 4) { pfcGuides(dailyGuide) }
                }
                .font(.footnote)
                .foregroundStyle(.secondary)
                .monospacedDigit()
            }
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("goal-decided")
    }

    private var goalLine: String {
        let target = WeightAmountText.kilograms(goal.targetWeightKilograms)
        guard let weightChange = goal.direction.weightChange else {
            return "\(target) を保つ"
        }
        return "\(TimelineDayText.label(for: weightChange.deadlineDay))までに \(target)"
    }

    private func pfcGuides(_ dailyGuide: DailyGuide) -> some View {
        ForEach(PFC.allCases, id: \.self) { pfc in
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                pfc.key
                Text(
                    "\(pfc.letter) \(NutritionText.amount(.exactly(Double(pfc.grams(in: dailyGuide))), of: pfc.nutrient))"
                )
            }
        }
    }
}
