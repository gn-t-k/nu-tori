public import Foundation

public struct SyncedAmountQuestion: Sendable, Equatable {
    public let mealId: UUID
    public let ingredientId: UUID
    public let subject: String
    public let estimatedGrams: Double
    public let choices: [Choice]
    public let answer: Answer?

    public init(
        mealId: UUID, ingredientId: UUID, subject: String, estimatedGrams: Double,
        choices: [Choice], answer: Answer?
    ) {
        self.mealId = mealId
        self.ingredientId = ingredientId
        self.subject = subject
        self.estimatedGrams = estimatedGrams
        self.choices = choices
        self.answer = answer
    }

    public struct Choice: Sendable, Equatable {
        public let label: String
        public let grams: Double

        public init(label: String, grams: Double) {
            self.label = label
            self.grams = grams
        }
    }

    public struct Answer: Sendable, Equatable {
        public let grams: Double
        public let rememberedNoteId: UUID?

        public init(grams: Double, rememberedNoteId: UUID?) {
            self.grams = grams
            self.rememberedNoteId = rememberedNoteId
        }
    }
}
