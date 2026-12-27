#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: GoalDecidedCard.Sample.allCases) { sample in
        GoalDecidedCard(
            goal: sample.goal, dailyGuide: sample.dailyGuide, firstMeal: sample.firstMeal
        )
        .padding()
        .background(Color(.systemGroupedBackground))
    }

    extension GoalDecidedCard {
        fileprivate enum Sample: CaseIterable {
            case losing
            case maintaining
            case dailyGuideNotArrived
            case askingFirstMeal

            var goal: Goal {
                switch self {
                case .losing, .dailyGuideNotArrived, .askingFirstMeal:
                    .sampleLosing(startedOn: .sampleToday)
                case .maintaining: .sampleMaintaining(startedOn: .sampleToday)
                }
            }

            var dailyGuide: DailyGuide? {
                switch self {
                case .losing, .maintaining, .askingFirstMeal: .sample(for: goal)
                case .dailyGuideNotArrived: nil
                }
            }

            var firstMeal: FirstMealEntry? {
                switch self {
                case .askingFirstMeal: FirstMealEntry(sendPhoto: {}, write: {})
                case .losing, .maintaining, .dailyGuideNotArrived: nil
                }
            }
        }
    }
#endif
