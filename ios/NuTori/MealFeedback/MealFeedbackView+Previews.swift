#if DEBUG
    import Foundation
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: MealFeedbackView.Sample.allCases) { sample in
        MealFeedbackView(
            feedback: MealFeedbackItem(
                mealId: UUID(),
                body: "記録した分では、今日はあと約 1,400 kcal 使えます。いまのカレーライス 2 杯半ほどの量です。",
                prompt: sample.prompt),
            answer: { _ in }, openAccount: {}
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
