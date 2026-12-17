import NuToriAPI
import NuToriCore
import SwiftUI

struct GoalSetupFlowCard: View {
    let content: GoalSetupFlowContent
    let actions: GoalSetupFlowActions
    let timeZone: () -> TimeZone

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            header
            page
                .id(content.page)
                .transition(pageTransition)
        }
        .animation(reduceMotion ? .easeInOut : .default, value: content.page)
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("goal-setup-flow")
    }

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var pageTransition: AnyTransition {
        reduceMotion
            ? .opacity
            : .asymmetric(
                insertion: .move(edge: .trailing).combined(with: .opacity),
                removal: .opacity)
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline) {
                Text("目標を立てる")
                    .font(.subheadline.weight(.semibold))
                Spacer()
                Button("閉じる", action: actions.close)
                    .font(.subheadline)
                    .frame(minHeight: 44)
                    .contentShape(Rectangle())
                    .accessibilityIdentifier("goal-setup-close")
            }
            HStack(spacing: 6) {
                ForEach(0..<content.progress.count, id: \.self) { index in
                    Circle()
                        .fill(
                            index == content.progress.index
                                ? Color.accentColor : Color(.tertiaryLabel)
                        )
                        .frame(width: 6, height: 6)
                }
            }
            .accessibilityElement()
            .accessibilityLabel("\(content.progress.index + 1)問目、全部で\(content.progress.count)問")
            .accessibilityIdentifier("goal-setup-progress")
        }
    }

    @ViewBuilder private var page: some View {
        switch content.page {
        case .direction:
            GoalSetupDirectionPage(content: content, actions: actions)
        case .deadline:
            GoalSetupDeadlinePage(content: content, actions: actions, timeZone: timeZone)
        case .awaitingPreview:
            waitingPage
        case .missingValues:
            GoalSetupMissingValuesPage(content: content, actions: actions)
        case .proposals:
            GoalSetupProposalsPage(content: content, actions: actions)
        case .customTargetWeight:
            GoalSetupCustomTargetWeightPage(content: content, actions: actions)
        case .maintenance:
            GoalSetupMaintenancePage(content: content, actions: actions)
        case .loseUnavailable:
            loseUnavailablePage
        case .stopped(let place):
            stoppedPage(place)
        }
    }

    private var waitingPage: some View {
        VStack(alignment: .leading, spacing: 16) {
            ProgressView()
                .frame(maxWidth: .infinity, minHeight: 120)
            GoalSetupFooter(page: content.page, goBack: actions.goBack) { EmptyView() }
        }
    }

    private var loseUnavailablePage: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(
                "1日の目安が \(NutritionText.kilocalories(DailyGuide.minimumEnergyKilocalories)) を下回るため、減量の目標案を出せません。"
            )
            .font(.subheadline)
            .fixedSize(horizontal: false, vertical: true)
            GoalSetupFooter(page: content.page, goBack: actions.goBack) {
                Button("維持にする", action: actions.chooseMaintainInstead)
                    .buttonStyle(.borderedProminent)
                    .accessibilityIdentifier("goal-setup-maintain-instead")
            }
        }
    }

    private func stoppedPage(_ place: GoalSetupPage.StopPlace) -> some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(GoalSetupUnreachableText.stopped(place))
                .font(.subheadline)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("goal-setup-unreachable")
            GoalSetupFooter(page: content.page, goBack: actions.goBack) {
                GoalSetupRetryButton(retry: actions.retry)
            }
        }
    }
}
