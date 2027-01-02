import NuToriCore
import SwiftUI

struct DayRow: View {
    let day: Timeline.Day

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    name
                    Spacer(minLength: 0)
                    eatenText
                    ZStack(alignment: .trailing) {
                        widestWeight.hidden()
                        weightText
                    }
                }
                .lineLimit(1)
                VStack(alignment: .leading, spacing: 4) {
                    name
                    eatenText
                    weightText
                }
            }
            switch breakdown {
            case .againstGuide(let bar, _): IntakeBarView(day: bar)
            case .amounts(let eaten, let afterAdding):
                if day.food != .noMeals {
                    PFCAmountsView(eaten: eaten, afterAdding: afterAdding)
                }
            }
        }
        .font(.subheadline)
        .monospacedDigit()
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(TimelineDayText.label(for: day.day))
        .accessibilityValue(
            [
                "食べた量 \(kilocalories ?? "記録なし")", spokenBreakdown,
                "体重 \(weight ?? "記録なし")",
            ].compactMap(\.self).joined(separator: "、"))
    }

    private var name: Text {
        Text(TimelineDayText.dayOfMonth(for: day.day))
    }

    private var eatenText: Text {
        Text(kilocalories ?? "記録なし")
    }

    private var weightText: some View {
        Text(weight ?? "体重なし")
            .font(.footnote)
            .foregroundStyle(.secondary)
    }

    private var widestWeight: Text {
        Text(verbatim: "100.0 kg").font(.footnote)
    }

    private var kilocalories: String? {
        day.food == .noMeals
            ? nil : NutritionText.amount(day.food.eatenKilocalories, of: .energyKcal)
    }

    private var weight: String? {
        day.representativeWeight.map { WeightAmountText.kilograms($0.record.kilograms) }
    }

    private var breakdown: DayIntake.Breakdown { day.intake.breakdown }

    private var spokenBreakdown: String? {
        switch breakdown {
        case .againstGuide(let bar, _): bar.guideFraction.map { _ in "1日の目安を超えた" }
        case .amounts(let eaten, _): day.food == .noMeals ? nil : eaten.spokenPFC
        }
    }
}
