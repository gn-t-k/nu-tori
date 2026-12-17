import NuToriAPI
import NuToriCore
import SwiftUI

struct GoalSetupUsedValuesLine: View {
    let usedValues: GoalSetupUsedValues?
    let pastWeightRecordDay: CalendarDay?
    let reviseMissingValues: () -> Void
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        Group {
            if let usedValues {
                line(usedValues)
            } else {
                expenditureRow(2250)
                    .hidden()
            }
        }
        .font(.footnote)
        .foregroundStyle(.secondary)
        .monospacedDigit()
        .fixedSize(horizontal: false, vertical: true)
    }

    @ViewBuilder private func line(_ usedValues: GoalSetupUsedValues) -> some View {
        let weightNote = pastWeightRecordDay.map {
            "体重は \(GoalSetupDayText.monthDay($0))までの記録を使っています。"
        }
        switch usedValues {
        case .formula(let body, let weightKilograms):
            VStack(alignment: .leading, spacing: 2) {
                if dynamicTypeSize.isAccessibilitySize {
                    Text(bodyText(body, weightKilograms: weightKilograms))
                    reviseButton
                } else {
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        Text(bodyText(body, weightKilograms: weightKilograms))
                            .fixedSize(horizontal: false, vertical: true)
                        Spacer(minLength: 0)
                        reviseButton
                    }
                }
                if let weightNote {
                    Text(weightNote)
                }
            }
            .accessibilityIdentifier("goal-setup-used-values")
        case .backCalculated(let kilocalories), .current(let kilocalories):
            VStack(alignment: .leading, spacing: 8) {
                expenditureRow(kilocalories)
                if let weightNote {
                    Text(weightNote)
                }
            }
            .accessibilityIdentifier("goal-setup-used-values")
        }
    }

    private var reviseButton: some View {
        Button("変える", action: reviseMissingValues)
            .frame(minHeight: 44)
            .contentShape(Rectangle())
            .accessibilityIdentifier("goal-setup-revise-missing-values")
    }

    private func expenditureRow(_ kilocalories: Int) -> some View {
        VStack(spacing: 8) {
            GoalSetupValueRow(
                label: "推定消費カロリー", value: NutritionText.kilocalories(kilocalories))
            Divider()
        }
    }

    private func bodyText(_ body: GoalSetupBody, weightKilograms: Double) -> String {
        let height = NutritionText.quantity(body.heightCentimeters, unit: "cm")
        let sex = GoalSetupBodyText.sex(body.sex)
        let activity =
            switch body.activity {
            case .steps: "歩数から"
            case .level(let level): GoalSetupBodyText.level(level)
            }
        return
            "\(height)・\(body.ageYears)歳・\(sex)・\(WeightAmountText.kilograms(weightKilograms))・\(activity)"
    }
}

extension GoalSetupUsedValuesLine {
    init(content: GoalSetupFlowContent, actions: GoalSetupFlowActions) {
        self.init(
            usedValues: content.usedValues,
            pastWeightRecordDay: content.pastWeightRecordDay,
            reviseMissingValues: actions.reviseMissingValues)
    }
}
