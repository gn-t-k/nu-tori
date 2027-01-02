import NuToriCore
import SwiftUI

struct DailyGuideChangeNoticeCard: View {
    let notice: DailyGuideChangeNotice
    let openGoal: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("1日の目安が変わりました")
                .font(.subheadline.weight(.semibold))
                .fixedSize(horizontal: false, vertical: true)
            VStack(alignment: .leading, spacing: 6) {
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        energyText
                        changeText
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        energyText
                        changeText
                    }
                }
                .monospacedDigit()
                .accessibilityElement(children: .combine)
                .accessibilityLabel(
                    "新しい1日の目安 \(NutritionText.kilocalories(notice.dailyGuide.energyKilocalories))、\(notice.changeText)"
                )
                .accessibilityIdentifier("daily-guide-change-value")
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 14) { pfcGuides }
                    VStack(alignment: .leading, spacing: 4) { pfcGuides }
                }
                .font(.footnote)
                .foregroundStyle(.secondary)
                .monospacedDigit()
            }
            Text(notice.reasonText)
                .font(.footnote)
                .foregroundStyle(.secondary)
                .monospacedDigit()
                .fixedSize(horizontal: false, vertical: true)
            Button(action: openGoal) {
                HStack(spacing: 4) {
                    Text("目標")
                    Image(systemName: "chevron.right")
                }
                .font(.subheadline)
                .frame(minHeight: 44)
                .contentShape(Rectangle())
            }
            .padding(.vertical, -10)
            .accessibilityLabel("目標")
            .accessibilityIdentifier("daily-guide-change-open-goal")
            .frame(maxWidth: .infinity, alignment: .trailing)
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("daily-guide-change-notice")
    }

    private var energyText: some View {
        Text(NutritionText.kilocalories(notice.dailyGuide.energyKilocalories))
            .font(.title2)
    }

    private var changeText: some View {
        Text(notice.changeText)
            .font(.subheadline)
            .foregroundStyle(.secondary)
    }

    private var pfcGuides: some View {
        ForEach(PFC.allCases, id: \.self) { pfc in
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                pfc.key
                Text(
                    "\(pfc.letter) \(NutritionText.amount(.exactly(Double(pfc.grams(in: notice.dailyGuide.amounts))), of: pfc.nutrient))"
                )
            }
        }
    }
}
