public import Foundation

public struct MealFeedbackItem: Hashable, Sendable {
    public let mealId: UUID
    public let body: String
    public let prompt: Prompt?

    public init(mealId: UUID, body: String, prompt: Prompt?) {
        self.mealId = mealId
        self.body = body
        self.prompt = prompt
    }

    init(_ feedback: MealFeedback, showsMealFeedback: Bool?) {
        self.init(
            mealId: feedback.mealId, body: feedback.body,
            prompt: feedback.asksSetting
                ? showsMealFeedback.map { .answered(shows: $0) } ?? .question : nil)
    }

    public enum Prompt: Hashable, Sendable {
        case question
        case answered(shows: Bool)
    }
}
