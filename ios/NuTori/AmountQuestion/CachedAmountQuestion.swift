import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedAmountQuestion {
    @Attribute(.unique) var mealId: UUID
    var ingredientId: UUID
    var subject: String
    var estimatedGrams: Double
    var choices: [StoredChoice]
    var answeredGrams: Double?
    var rememberedNoteId: UUID?

    init(_ question: AmountQuestion) {
        mealId = question.mealId
        ingredientId = question.ingredientId
        subject = question.subject
        estimatedGrams = question.estimatedGrams
        choices = question.choices.map(StoredChoice.init)
        answeredGrams = question.answer?.grams
        rememberedNoteId = question.answer?.rememberedNoteId
    }

    func apply(_ question: AmountQuestion) {
        ingredientId = question.ingredientId
        subject = question.subject
        estimatedGrams = question.estimatedGrams
        choices = question.choices.map(StoredChoice.init)
        answeredGrams = question.answer?.grams
        rememberedNoteId = question.answer?.rememberedNoteId
    }

    func amountQuestion() -> AmountQuestion {
        AmountQuestion(
            mealId: mealId, ingredientId: ingredientId, subject: subject,
            estimatedGrams: estimatedGrams,
            choices: choices.map { .init(label: $0.label, grams: $0.grams) },
            answer: answeredGrams.map { .init(grams: $0, rememberedNoteId: rememberedNoteId) })
    }

    nonisolated struct StoredChoice: Codable {
        var label: String
        var grams: Double

        init(_ choice: AmountQuestion.Choice) {
            label = choice.label
            grams = choice.grams
        }
    }
}
