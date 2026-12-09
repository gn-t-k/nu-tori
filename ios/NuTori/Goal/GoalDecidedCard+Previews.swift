#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: GoalDecidedCard.Sample.allCases) { sample in
        GoalDecidedCard(goal: sample.goal, dailyGuide: sample.dailyGuide)
            .padding()
            .background(Color(.systemGroupedBackground))
    }

    extension GoalDecidedCard {
        fileprivate enum Sample: CaseIterable {
            case losing
            case maintaining
            case dailyGuideNotArrived

            var goal: Goal {
                switch self {
                case .losing, .dailyGuideNotArrived: .sampleLosing(startedOn: .sampleToday)
                case .maintaining: .sampleMaintaining(startedOn: .sampleToday)
                }
            }

            var dailyGuide: DailyGuide? {
                switch self {
                case .losing, .maintaining: .sample(for: goal)
                case .dailyGuideNotArrived: nil
                }
            }
        }
    }
#endif
