#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: GoalSetupNoticeCard.Sample.allCases) { sample in
        ScrollView {
            GoalSetupNoticeCard(
                currentGoal: sample.currentGoal,
                flow: sample.flow,
                firstMeal: sample.firstMeal,
                timeZone: DeviceClock.live.timeZone,
                open: { _ in }
            )
            .padding()
        }
        .background(Color(.systemGroupedBackground))
    }

    extension GoalSetupNoticeCard {
        fileprivate enum Sample: CaseIterable {
            case unanswered
            case askingFirstMeal
            case paused
            case expanded
            case decided

            var currentGoal: CurrentGoal? {
                switch self {
                case .unanswered, .askingFirstMeal, .paused, .expanded: nil
                case .decided: Self.decidedGoal
                }
            }

            var flow: GoalSetupNoticeCard.Flow {
                switch self {
                case .unanswered, .askingFirstMeal, .decided: .notStarted
                case .paused: .paused
                case .expanded:
                    .expanded(
                        GoalSetupFlowContent(
                            page: .direction, progress: .init(count: 3, index: 0), direction: nil,
                            deadline: GoalDeadlineChoices(startDay: .sampleToday).initialDay,
                            deadlineChoices: GoalDeadlineChoices(startDay: .sampleToday),
                            missingValues: nil, proposals: nil, selectedPace: nil,
                            customTargetWeight: nil, decision: .idle, unreachableRequest: nil,
                            showsRecalculated: false, usedValues: nil, pastWeightRecordDay: nil),
                        .none)
                }
            }

            var firstMeal: FirstMealEntry? {
                switch self {
                case .askingFirstMeal: FirstMealEntry(sendPhoto: {}, write: {})
                case .unanswered, .paused, .expanded, .decided: nil
                }
            }

            private static var decidedGoal: CurrentGoal? {
                let goal = Goal.sampleLosing(startedOn: .sampleToday)
                return CurrentGoal(
                    today: .sampleToday, goals: [goal], dailyGuides: [.sample(for: goal)])
            }
        }
    }
#endif
