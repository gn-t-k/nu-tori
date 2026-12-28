#if DEBUG
    import Foundation
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: MealFeedbackView.Sample.allCases) { sample in
        MealFeedbackView(
            feedback: MealFeedbackItem(
                mealId: UUID(),
                body: "カレーは脂質が多めなので、夜は焼き魚や豆腐にすると、バランスがとれます。",
                prompt: sample.prompt),
            answer: { _ in }, writeInterest: {}, openAccount: {}
        )
        .padding()
        .background(Color(.systemGroupedBackground))
    }

    extension MealFeedbackView {
        fileprivate enum Sample: CaseIterable {
            case plain
            case question
            case answeredToShow
            case answeredToHide

            var prompt: MealFeedbackItem.Prompt? {
                switch self {
                case .plain: nil
                case .question: .question
                case .answeredToShow: .answered(shows: true)
                case .answeredToHide: .answered(shows: false)
                }
            }
        }
    }
#endif
