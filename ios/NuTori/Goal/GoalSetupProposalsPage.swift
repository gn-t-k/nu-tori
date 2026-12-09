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
                    GoalProposalRow(
                        proposal: offered,
                        isSelected: offered.pace == content.selectedPace,
                        isRecommended: offered.pace == .standard
                    ) {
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
                GoalProposalRow(
                    proposal: GoalProposals.OfferedProposal(
                        pace: pace, targetWeightKilograms: 70.0,
                        dailyGuide: DailyGuidePlan(
                            energyKilocalories: 2000, proteinGrams: 0, fatGrams: 0,
                            carbohydrateGrams: 0),
                        difficulty: pace, dailyGuideDifferenceKilocalories: -400),
                    isSelected: false,
                    isRecommended: pace == .standard, select: {})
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

private struct GoalProposalRow: View {
    let proposal: GoalProposals.OfferedProposal
    let isSelected: Bool
    let isRecommended: Bool
    let select: () -> Void

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        Button(action: select) {
            HStack(alignment: .center, spacing: 12) {
                Image(systemName: "checkmark")
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(Color.accentColor)
                    .opacity(isSelected ? 1 : 0)
                    .accessibilityHidden(true)
                if dynamicTypeSize.isAccessibilitySize {
                    VStack(alignment: .leading, spacing: 4) {
                        summary
                        values(alignment: .leading)
                    }
                } else {
                    HStack(alignment: .center, spacing: 12) {
                        summary
                        Spacer(minLength: 0)
                        values(alignment: .trailing)
                    }
                }
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(.tertiarySystemFill), in: RoundedRectangle(cornerRadius: 10))
            .overlay {
                if isSelected {
                    RoundedRectangle(cornerRadius: 10).strokeBorder(
                        Color.accentColor, lineWidth: 1.5)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
        .accessibilityIdentifier("goal-setup-proposal-\(proposal.pace.rawValue)")
    }

    private var summary: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(GoalSetupDifficultyText.paceName(proposal.pace))
                    .font(.subheadline.weight(.semibold))
                if isRecommended {
                    Text("おすすめ")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                        .padding(.horizontal, 4)
                        .overlay(
                            RoundedRectangle(cornerRadius: 4)
                                .strokeBorder(Color(.tertiaryLabel), lineWidth: 0.5))
                }
            }
            Text(WeightAmountText.kilograms(proposal.targetWeightKilograms))
                .font(.footnote)
                .foregroundStyle(.secondary)
                .monospacedDigit()
        }
    }

    private func values(alignment: HorizontalAlignment) -> some View {
        VStack(alignment: alignment, spacing: 2) {
            Text(NutritionText.kilocalories(proposal.dailyGuide.energyKilocalories))
                .font(.subheadline.weight(.semibold))
            Text(
                GoalSetupDifficultyText.signedDifference(
                    proposal.dailyGuideDifferenceKilocalories)
            )
            .font(.footnote)
            .foregroundStyle(.secondary)
        }
        .monospacedDigit()
        .fixedSize()
    }
}
