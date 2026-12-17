import NuToriAPI
import NuToriCore
import SwiftUI

struct GoalSetupMaintenancePage: View {
    let content: GoalSetupFlowContent
    let actions: GoalSetupFlowActions

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            if case .maintenance(let maintenance)? = content.proposals?.plan {
                Group {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("\(WeightAmountText.kilograms(maintenance.targetWeightKilograms)) を保つ")
                            .font(.title2.weight(.semibold))
                            .fixedSize(horizontal: false, vertical: true)
                        GoalSetupValueRow(
                            label: "1日の目安",
                            value: NutritionText.kilocalories(
                                maintenance.dailyGuide.energyKilocalories))
                    }
                    .monospacedDigit()
                    .accessibilityElement(children: .combine)
                    .accessibilityIdentifier("goal-setup-maintenance")
                    if content.showsRecalculated {
                        GoalSetupRecalculatedNote()
                    }
                }
                .dimmedWhileDeciding(content.isDeciding)
                if content.unreachableRequest == .decision {
                    Text(GoalSetupUnreachableText.decision)
                        .font(.footnote)
                        .fixedSize(horizontal: false, vertical: true)
                        .accessibilityIdentifier("goal-setup-unreachable")
                }
                GoalSetupMedicalNote(isDeciding: content.isDeciding)
                GoalSetupStartButton(
                    title: "維持で始める", identifier: "goal-setup-maintain-start",
                    isDeciding: content.isDeciding, decide: actions.decide)
                GoalSetupFooter(page: content.page, goBack: actions.goBack) {
                    if content.unreachableRequest == .decision {
                        GoalSetupRetryButton(retry: actions.retry)
                    }
                }
                .dimmedWhileDeciding(content.isDeciding)
            } else {
                ProgressView()
                    .frame(maxWidth: .infinity, minHeight: 120)
                GoalSetupFooter(page: content.page, goBack: actions.goBack) { EmptyView() }
            }
        }
    }
}
