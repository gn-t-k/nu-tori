import NuToriAPI
import NuToriCore
import SwiftUI

struct GoalSetupCustomTargetWeightPage: View {
    let content: GoalSetupFlowContent
    let actions: GoalSetupFlowActions

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            GoalSetupUsedValuesLine(content: content, actions: actions)
            Text("\(GoalSetupDayText.monthDay(content.deadline))までの目標体重を決める")
                .font(.headline)
                .fixedSize(horizontal: false, vertical: true)
            if let custom = content.customTargetWeight {
                Group {
                    stepper(custom)
                    slider(custom)
                    assessment(custom)
                    if let note = correctionText(custom) {
                        Text(note)
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                            .monospacedDigit()
                            .fixedSize(horizontal: false, vertical: true)
                            .accessibilityIdentifier("goal-setup-custom-corrected")
                    }
                }
                .dimmedWhileDeciding(content.isDeciding)
            }
            if content.showsRecalculated {
                GoalSetupRecalculatedNote()
            }
            if let unreachable = unreachableText {
                Text(unreachable)
                    .font(.footnote)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("goal-setup-unreachable")
            }
            GoalSetupMedicalNote(isDeciding: content.isDeciding)
            GoalSetupStartButton(
                title: "この目標で始める", identifier: "goal-setup-custom-start",
                isDeciding: content.isDeciding, decide: actions.decide)
            GoalSetupFooter(page: content.page, goBack: actions.goBack) {
                if content.unreachableRequest != nil {
                    GoalSetupRetryButton(retry: actions.retry)
                }
            }
            .dimmedWhileDeciding(content.isDeciding)
        }
    }

    @State private var typedText = ""
    @State private var showsField = false
    @FocusState private var typing: Bool

    private var unreachableText: String? {
        switch content.unreachableRequest {
        case .customTargetWeight: GoalSetupUnreachableText.customTargetWeight
        case .decision: GoalSetupUnreachableText.decision
        case nil: nil
        }
    }

    private func stepper(_ custom: CustomTargetWeight) -> some View {
        HStack(spacing: 12) {
            WeightStepButton(title: "−", label: "0.1 kg 減らす", enabled: custom.canDecrease) {
                move(to: custom.kilograms - 0.1)
            }
            value(custom)
            WeightStepButton(title: "+", label: "0.1 kg 増やす", enabled: custom.canIncrease) {
                move(to: custom.kilograms + 0.1)
            }
        }
        .frame(maxWidth: .infinity)
    }

    private func value(_ custom: CustomTargetWeight) -> some View {
        WeightValueField(
            shownText: String(
                format: "%.1f", locale: Locale(identifier: "en_US_POSIX"), custom.kilograms),
            text: $typedText,
            showsField: $showsField,
            typing: $typing,
            fieldLabel: "目標体重の値",
            shownLabel: "目標体重",
            shownValue: WeightAmountText.kilograms(custom.kilograms),
            beginTyping: { typedText = "" },
            textChanged: { _, next in
                let sanitized = WeightDecimalText.sanitized(next)
                if sanitized != next {
                    typedText = sanitized
                }
            },
            endTyping: commitTyped
        )
        .accessibilityIdentifier("goal-setup-custom-value")
    }

    @ViewBuilder private func slider(_ custom: CustomTargetWeight) -> some View {
        let range = custom.range.minimumKilograms...custom.range.maximumKilograms
        if range.lowerBound < range.upperBound {
            VStack(spacing: 2) {
                Slider(
                    value: Binding(
                        get: { custom.kilograms },
                        set: { move(to: $0) }),
                    in: range, step: 0.1
                )
                .accessibilityLabel("目標体重")
                .accessibilityValue(WeightAmountText.kilograms(custom.kilograms))
                paceMarks(in: range)
            }
        }
    }

    private func paceMarks(in range: ClosedRange<Double>) -> some View {
        Text("ゆるめ")
            .font(.caption2)
            .hidden()
            .frame(maxWidth: .infinity)
            .overlay {
                GeometryReader { geo in
                    // スライダーのつまみの半分だけ、両端が内側に寄る
                    let inset: CGFloat = 14
                    let width = max(geo.size.width - inset * 2, 0)
                    ForEach(offeredProposals, id: \.pace) { proposal in
                        let fraction =
                            (proposal.targetWeightKilograms - range.lowerBound)
                            / (range.upperBound - range.lowerBound)
                        Text(GoalSetupDifficultyText.paceName(proposal.pace))
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                            .fixedSize()
                            .position(
                                x: inset + width * min(max(fraction, 0), 1),
                                y: geo.size.height / 2)
                    }
                }
            }
            .accessibilityHidden(true)
    }

    private var offeredProposals: [GoalProposals.OfferedProposal] {
        guard case .weightChange(let weightChange)? = content.proposals?.plan else { return [] }
        return weightChange.offeredProposals
    }

    private func assessment(_ custom: CustomTargetWeight) -> some View {
        HStack(alignment: .center, spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text("この目標の1日の目安")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                Text(
                    NutritionText.kilocalories(
                        custom.assessment.dailyGuide.energyKilocalories)
                )
                .font(.title2)
                .monospacedDigit()
                Text(
                    GoalSetupDifficultyText.difference(
                        custom.assessment.dailyGuideDifferenceKilocalories)
                )
                .font(.footnote)
                .foregroundStyle(.secondary)
                .monospacedDigit()
                .fixedSize(horizontal: false, vertical: true)
            }
            .opacity(custom.isAssessing ? 0.4 : 1)
            Spacer(minLength: 0)
            if custom.isAssessing {
                ProgressView()
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(.tertiarySystemFill), in: RoundedRectangle(cornerRadius: 10))
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("goal-setup-custom-assessment")
    }

    private func correctionText(_ custom: CustomTargetWeight) -> String? {
        guard let reason = custom.correctedReason else { return nil }
        let deadline = GoalSetupDayText.monthDay(content.deadline)
        let kilograms = WeightAmountText.kilograms(custom.kilograms)
        switch reason {
        case .dailyGuideBelowMinimum:
            return
                "1日の目安が \(NutritionText.kilocalories(DailyGuide.minimumEnergyKilocalories)) を下回るため、\(deadline)までに目指せるのは \(kilograms) までです。"
        case .notOnDirectionSide:
            return custom.direction == .lose
                ? "減量では、\(kilograms) より重い目標は立てられません。"
                : "増量では、\(kilograms) より軽い目標は立てられません。"
        case .paceTooFast, .unknown:
            return "\(deadline)までに目指せるのは \(kilograms) までです。"
        }
    }

    private func move(to kilograms: Double) {
        actions.setCustomTargetWeight(kilograms)
    }

    private func commitTyped() {
        guard let kilograms = WeightDecimalText.kilograms(typedText) else { return }
        move(to: kilograms)
    }
}
