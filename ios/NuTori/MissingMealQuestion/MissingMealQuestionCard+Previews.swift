#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: MissingMealQuestion.samples) { question in
        MissingMealQuestionCard(question: question, answer: { _ in })
            .padding()
            .background(Color(.systemGroupedBackground))
    }
#endif
