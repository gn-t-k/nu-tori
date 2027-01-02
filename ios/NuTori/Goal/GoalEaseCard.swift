import NuToriAPI
import NuToriCore
import SwiftUI

struct GoalEaseCard: View {
    let ease: GoalEaseInteraction

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            header
            switch ease.stage {
            case .closed, .loading:
                loading
            case .unreachable:
                unreachable
            case .unavailable(let reason):
                Text(Self.unavailableText(reason))
                    .font(.subheadline)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("goal-ease-unavailable")
            case .choosing(let offer):
                choosing(offer, isDeciding: false, isUndecided: false)
            case .deciding(let offer):
                choosing(offer, isDeciding: true, isUndecided: false)
            case .undecided(let offer):
                choosing(offer, isDeciding: false, isUndecided: true)
            }
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("goal-ease")
    }

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private var header: some View {
        HStack(alignment: .firstTextBaseline) {
            Text("きついとき")
                .font(.subheadline.weight(.semibold))
            Spacer()
            Button("閉じる", action: ease.close)
                .font(.subheadline)
                .frame(minHeight: 44)
                .contentShape(Rectangle())
                .disabled(isDeciding)
                .accessibilityIdentifier("goal-ease-close")
        }
    }

    private var isDeciding: Bool {
        if case .deciding = ease.stage { true } else { false }
    }

    private var loading: some View {
        HStack(spacing: 8) {
            ProgressView()
            Text("選べるものを計算しています…")
                .font(.footnote)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, minHeight: 120)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("goal-ease-waiting")
    }

    private var unreachable: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("インターネットにつながると、選べるものを出せます。")
                .font(.subheadline)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("goal-ease-unreachable")
            GoalSetupRetryButton(retry: ease.reload)
                .frame(maxWidth: .infinity, alignment: .trailing)
        }
    }

    private static func unavailableText(_ reason: GoalEaseFlow.UnavailableReason) -> String {
        switch reason {
        case .deadlineTooClose:
            "期限まで14日を切っているので、休めません。ペースをゆるめても、今より楽な1日の目安になりません。"
        case .goalNotEasable:
            "今の目標は、休むことも、ペースをゆるめることもできません。"
        }
    }

    @ViewBuilder private func choosing(
        _ offer: GoalEaseOffer, isDeciding: Bool, isUndecided: Bool
    ) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("どう緩めますか？")
                .font(.headline)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("goal-ease-heading")
            VStack(spacing: 8) {
                ForEach(offer.choices) { choice in
                    GoalChoiceRow(
                        title: offer.title(of: choice), note: offer.note(of: choice),
                        energyKilocalories: choice.dailyGuide.energyKilocalories,
                        difference: offer.differenceText(of: choice),
                        isSelected: choice.id == offer.selected.id, isRecommended: false,
                        identifier: Self.identifier(of: choice.id)
                    ) {
                        ease.select(choice.id)
                    }
                }
            }
            details(offer)
        }
        .dimmedWhileDeciding(isDeciding)
        if offer.isRecalculated {
            Text("値が変わったので、計算し直しました。")
                .font(.footnote)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("goal-ease-recalculated")
        }
        if isUndecided {
            Text("インターネットにつながると、決められます。")
                .font(.footnote)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("goal-ease-undecided")
        }
        GoalSetupMedicalNote(isDeciding: isDeciding)
        GoalSetupStartButton(
            title: offer.decideTitle, identifier: "goal-ease-decide", isDeciding: isDeciding,
            decide: ease.decide)
    }

    private func details(_ offer: GoalEaseOffer) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            detailRow("1日の目安") {
                ForEach(offer.dailyGuideText, id: \.self) { Text($0) }
            }
            .accessibilityIdentifier("goal-ease-daily-guide")
            detailRow("期限") {
                Text(
                    "\(offer.currentDeadlineText) → \(Text(offer.deadlineText).fontWeight(.semibold))"
                )
                .accessibilityLabel("\(offer.currentDeadlineText)から\(offer.deadlineText)へ")
                Text(offer.extensionText)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
            .accessibilityIdentifier("goal-ease-deadline")
            detailRow("目標の体重") {
                Text(offer.targetWeightText)
            }
            .accessibilityIdentifier("goal-ease-target-weight")
        }
        .font(.subheadline)
        .monospacedDigit()
    }

    private func detailRow(_ label: String, @ViewBuilder values: () -> some View) -> some View {
        Group {
            if dynamicTypeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: 2) {
                    Text(label)
                        .foregroundStyle(.secondary)
                    values()
                }
            } else {
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    Text(label)
                        .foregroundStyle(.secondary)
                    Spacer(minLength: 0)
                    VStack(alignment: .trailing, spacing: 2) { values() }
                        .multilineTextAlignment(.trailing)
                }
            }
        }
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityElement(children: .combine)
    }

    private static func identifier(of id: GoalEaseOffer.Choice.ID) -> String {
        switch id {
        case .rest(let days): "goal-ease-rest-\(days)"
        case .slowerPace: "goal-ease-slower-pace"
        }
    }
}
