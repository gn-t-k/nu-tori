import NuToriAPI
import NuToriCore
import SwiftUI

struct GoalSetupProposalsPage: View {
    let content: GoalSetupFlowContent
    let actions: GoalSetupFlowActions

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            GoalSetupUsedValuesLine(content: content, actions: actions)
            Text("\(GoalSetupDayText.monthDay(content.deadline))までの目標を選んでください")
                .font(.headline)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("goal-setup-proposals-heading")
            Group {
                if case .weightChange(let weightChange)? = content.proposals?.plan {
                    rows(weightChange)
                } else {
                    waitingRows
                }
            }
            .dimmedWhileDeciding(content.isDeciding)
            if content.showsRecalculated {
                GoalSetupRecalculatedNote()
            }
            if content.unreachableRequest == .decision {
                Text(GoalSetupUnreachableText.decision)
                    .font(.footnote)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("goal-setup-unreachable")
            }
            GoalSetupMedicalNote(isDeciding: content.isDeciding)
            GoalSetupStartButton(
                title: "この目標で始める", identifier: "goal-setup-proposal-start",
                isDeciding: content.isDeciding, decide: actions.decide
            )
            .disabled(content.proposals == nil)
            GoalSetupFooter(page: content.page, goBack: actions.goBack) {
                if content.unreachableRequest == .decision {
                    GoalSetupRetryButton(retry: actions.retry)
                } else {
                    Button("目標体重を自分で決める", action: actions.openCustomTargetWeight)
                        .font(.subheadline)
                        .frame(minHeight: 44)
                        .contentShape(Rectangle())
                        .accessibilityIdentifier("goal-setup-open-custom")
                        .opacity(content.proposals == nil ? 0 : 1)
                        .disabled(content.proposals == nil)
                }
            }
            .dimmedWhileDeciding(content.isDeciding)
        }
    }

    private func rows(_ weightChange: GoalProposals.WeightChange) -> some View {
        VStack(spacing: 8) {
            ForEach(weightChange.proposals, id: \.pace) { proposal in
                switch proposal {
                case .offered(let offered):
                    proposalRow(offered, isSelected: offered.pace == content.selectedPace) {
                        actions.selectPace(offered.pace)
                    }
                case .unavailable(let pace, let reason):
                    unavailableRow(pace: pace, reason: reason)
                }
            }
        }
    }

    private var waitingRows: some View {
        VStack(spacing: 8) {
            ForEach(GoalProposals.Pace.allCases, id: \.self) { pace in
                proposalRow(
                    GoalProposals.OfferedProposal(
                        pace: pace, targetWeightKilograms: 70.0,
                        dailyGuide: DailyGuidePlan(
                            energyKilocalories: 2000, proteinGrams: 0, fatGrams: 0,
                            carbohydrateGrams: 0),
                        difficulty: pace, dailyGuideDifferenceKilocalories: -400),
                    isSelected: false, select: {})
            }
        }
        .hidden()
        .overlay {
            HStack(spacing: 8) {
                ProgressView()
                Text("目標案を計算しています…")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("goal-setup-proposals-waiting")
        }
    }

    private func proposalRow(
        _ proposal: GoalProposals.OfferedProposal, isSelected: Bool, select: @escaping () -> Void
    ) -> some View {
        GoalChoiceRow(
            title: GoalSetupDifficultyText.paceName(proposal.pace),
            note: WeightAmountText.kilograms(proposal.targetWeightKilograms),
            energyKilocalories: proposal.dailyGuide.energyKilocalories,
            difference: GoalSetupDifficultyText.signedDifference(
                proposal.dailyGuideDifferenceKilocalories),
            isSelected: isSelected, isRecommended: proposal.pace == .standard,
            identifier: "goal-setup-proposal-\(proposal.pace.rawValue)", select: select)
    }

    private func unavailableRow(pace: GoalProposals.Pace, reason: GoalProposals.UnavailableReason)
        -> some View
    {
        VStack(alignment: .leading, spacing: 2) {
            Text(GoalSetupDifficultyText.paceName(pace))
                .font(.subheadline.weight(.semibold))
            Text(unavailableText(reason))
                .font(.footnote)
                .fixedSize(horizontal: false, vertical: true)
        }
        .foregroundStyle(.secondary)
        .padding(.horizontal, 14)
        .padding(.vertical, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .overlay(
            RoundedRectangle(cornerRadius: 10).strokeBorder(Color(.separator), lineWidth: 0.5)
        )
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("goal-setup-proposal-unavailable")
    }

    private func unavailableText(_ reason: GoalProposals.UnavailableReason) -> String {
        switch reason {
        case .dailyGuideBelowMinimum:
            "1日の目安が \(NutritionText.kilocalories(DailyGuide.minimumEnergyKilocalories)) を下回るため、出せません"
        case .unknown: "出せません"
        }
    }
}
