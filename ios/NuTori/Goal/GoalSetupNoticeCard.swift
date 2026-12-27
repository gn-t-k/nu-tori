import NuToriCore
import SwiftUI

struct GoalSetupNoticeCard: View {
    let currentGoal: CurrentGoal?
    let flow: Flow
    let firstMeal: FirstMealEntry?
    let timeZone: () -> TimeZone
    let open: (GoalSetupObservation.Entry) -> Void

    var body: some View {
        // Group に付けた修飾子は中の形ごとに付き、形が替わると新しい形の修飾子が最初の値から始まって、弾みも触覚も起きない。入れ物1つに付ける
        ZStack {
            if let currentGoal {
                GoalDecidedCard(
                    goal: currentGoal.goal, dailyGuide: currentGoal.dailyGuide,
                    firstMeal: firstMeal
                )
                .transition(decided)
            } else if case .expanded(let content, let actions) = flow {
                GoalSetupFlowCard(content: content, actions: actions, timeZone: timeZone)
                    .transition(expansion)
            } else {
                VStack {
                    closedCard
                    if let firstMeal {
                        FirstMealCard(entry: firstMeal)
                            .transition(.opacity)
                    }
                }
                .transition(expansion)
            }
        }
        .animation(animation(to: form), value: form)
        .haptic(.goalDecided, trigger: form) { old, new in
            old != .decided && new == .decided
        }
    }

    enum Flow {
        case notStarted
        case paused
        case expanded(GoalSetupFlowContent, GoalSetupFlowActions)

        var expandedPage: GoalSetupPage? {
            switch self {
            case .notStarted, .paused: nil
            case .expanded(let content, _): content.page
            }
        }
    }

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private enum Form: Equatable {
        case decided
        case expanded
        case closed
    }

    private var isPaused: Bool {
        if case .paused = flow { true } else { false }
    }

    private var form: Form {
        if currentGoal != nil { return .decided }
        return flow.expandedPage == nil ? .closed : .expanded
    }

    // DESIGN.md の「動き」の「弾ませない」に従わず、目標が決まったときだけ弾ませる。数か月に1回の気持ちが動く場面のため
    private func animation(to form: Form) -> Animation {
        if reduceMotion { return .easeInOut }
        return form == .decided ? .spring(duration: 0.4, bounce: 0.15) : .default
    }

    private var decided: AnyTransition {
        reduceMotion ? .opacity : .opacity.combined(with: .scale(scale: 0.96))
    }

    private var expansion: AnyTransition {
        .asymmetric(
            insertion: reduceMotion
                ? .opacity : .opacity.combined(with: .scale(scale: 0.98, anchor: .top)),
            removal: .opacity)
    }

    private var closedCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("目標を立てる")
                .font(.subheadline.weight(.semibold))
            Text("目標を立てると、1日に食べる量の目安が出ます。")
                .font(.subheadline)
                .fixedSize(horizontal: false, vertical: true)
            Button(isPaused ? "続ける" : "目標を立てる") {
                open(.noticeCard)
            }
            .buttonStyle(.borderedProminent)
            .accessibilityIdentifier("goal-setup-start")
            .frame(maxWidth: .infinity, alignment: .trailing)
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("goal-setup-notice")
    }
}

extension GoalSetupNoticeCard.Flow {
    @MainActor
    init(
        _ flow: GoalSetupFlow?, on place: GoalSetupSession.Place,
        openedOn openedPlace: GoalSetupSession.Place
    ) {
        guard let flow else {
            self = .notStarted
            return
        }
        if flow.isOpen, place != openedPlace {
            self = .paused
        } else if flow.isOpen {
            self = .expanded(
                GoalSetupFlowContent(flow), GoalSetupFlowActions(flow, close: flow.close))
        } else {
            self = flow.hasProgress ? .paused : .notStarted
        }
    }
}
