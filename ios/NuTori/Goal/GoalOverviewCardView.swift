import NuToriCore
import SwiftUI

struct GoalOverviewCardView: View {
    let card: GoalOverview.Card
    let easing: GoalOverview.Ease?
    let ease: GoalEaseInteraction
    let openEase: () -> Void
    let act: (GoalOverview.Card.Action) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            content
            easeRow
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("goal-card")
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 6) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    summary
                    Spacer(minLength: 0)
                    switchButton
                        .padding(.vertical, -12)
                }
                VStack(alignment: .leading, spacing: 0) {
                    summary
                    switchButton
                }
            }
            Text(card.title)
                .font(.title2.weight(.bold))
                .monospacedDigit()
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("goal-card-title")
            if let detail = card.detail {
                Text(detail)
                    .font(card.action == .switchGoal ? .subheadline : .footnote)
                    .foregroundStyle(card.action == .switchGoal ? .primary : .secondary)
                    .monospacedDigit()
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("goal-card-detail")
            }
            if let lateAchievement = card.lateAchievement {
                Text(lateAchievement)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let label = filledLabel {
                Button(label) {
                    act(card.action)
                }
                .buttonStyle(.borderedProminent)
                .font(.subheadline.weight(.semibold))
                .padding(.top, 6)
                .accessibilityIdentifier("goal-card-action")
            }
        }
        .padding()
    }

    @ViewBuilder private var easeRow: some View {
        switch easing {
        case .offered?:
            Divider()
            openEaseButton
        case .resting(let resting)?:
            Divider()
            GoalRestEndRow(resting: resting, ending: ease.ending) {
                ease.endRest(resting.restId)
            }
        case nil:
            EmptyView()
        }
    }

    private var openEaseButton: some View {
        Button(action: openEase) {
            HStack(spacing: 12) {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 12) {
                        easeName
                        Spacer(minLength: 0)
                        easeWays
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        easeName
                        easeWays
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.vertical, 10)
                }
                Image(systemName: "chevron.right")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(Color(.tertiaryLabel))
            }
            .padding(.horizontal)
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
        .accessibilityIdentifier("goal-ease-open")
    }

    private var easeName: some View {
        Text("きついとき")
            .foregroundStyle(Color.primary)
    }

    private var easeWays: some View {
        Text("休む・ゆるめる")
            .foregroundStyle(Color(.secondaryLabel))
    }

    private var summary: some View {
        Text(card.summary)
            .font(.footnote)
            .foregroundStyle(.secondary)
            .monospacedDigit()
            .fixedSize(horizontal: false, vertical: true)
    }

    @ViewBuilder private var switchButton: some View {
        if card.action == .switchGoal {
            Button {
                act(.switchGoal)
            } label: {
                Text("目標を切り替える")
                    .multilineTextAlignment(.leading)
            }
            .font(.subheadline)
            .frame(minHeight: 44)
            .contentShape(Rectangle())
            .accessibilityIdentifier("goal-switch")
        }
    }

    private var filledLabel: String? {
        switch card.action {
        case .switchGoal: nil
        case .chooseNextGoal: "次の目標を選ぶ"
        case .setNextGoal: "次の目標を立てる"
        }
    }
}
