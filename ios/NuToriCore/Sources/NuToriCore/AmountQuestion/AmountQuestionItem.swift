import Foundation

public struct AmountQuestionItem: Hashable, Sendable {
    public let question: AmountQuestion
    public let amount: Amount?
    public let rememberedNote: PersonalNote?

    public init(question: AmountQuestion, amount: Amount?, rememberedNote: PersonalNote?) {
        self.question = question
        self.amount = amount
        self.rememberedNote = rememberedNote
    }

    public enum Amount: Hashable, Sendable {
        case asked(Ingredient)
        case answered(Ingredient, offersChange: Bool)

        fileprivate var ingredient: Ingredient {
            switch self {
            case .asked(let ingredient), .answered(let ingredient, _): ingredient
            }
        }
    }

    static func itemsByMealId(
        _ questions: [AmountQuestion], meals: [MealCard], notes: [PersonalNote]
    ) -> [UUID: AmountQuestionItem] {
        let cards = Dictionary(
            meals.map { ($0.meal.id, $0) }, uniquingKeysWith: { first, _ in first })
        let latestSentAt = meals.map(\.meal.sentAt).max()
        let items = questions.compactMap { question in
            cards[question.mealId].flatMap { card in
                AmountQuestionItem(
                    question, card: card, isLatestMeal: card.meal.sentAt == latestSentAt,
                    notes: notes)
            }
        }
        return Dictionary(
            items.map { ($0.question.mealId, $0) }, uniquingKeysWith: { _, last in last })
    }

    private init?(
        _ question: AmountQuestion, card: MealCard, isLatestMeal: Bool, notes: [PersonalNote]
    ) {
        let amount = card.contents.dishes.lazy.flatMap(\.ingredients)
            .first { $0.id == question.ingredientId }
            .flatMap {
                Amount(
                    $0, for: question, isLatestMeal: isLatestMeal,
                    offersEdits: MealEditOffer(card: card).offersEdits(of: $0))
            }
        let rememberedNote = question.answer?.rememberedNoteId.flatMap { noteId in
            notes.first { $0.id == noteId }
        }
        guard amount != nil || rememberedNote != nil else { return nil }
        self.init(question: question, amount: amount, rememberedNote: rememberedNote)
    }

    public var title: String {
        let choosesSliceThickness = question.choices.contains { $0.label.hasSuffix("枚切り") }
        return choosesSliceThickness
            ? "\(question.subject)は何枚切り？" : "\(question.subject)の量は？"
    }

    public var currentAmountText: String? {
        switch amount {
        case .asked(let ingredient): "今は \(Self.text(grams: ingredient.grams)) で見積もり"
        case .answered(let ingredient, _): "今は \(Self.text(grams: ingredient.grams))"
        case nil: nil
        }
    }

    public var answeredText: String? {
        guard case .answered(let ingredient, _) = amount else { return nil }
        let answered = "\(question.subject) \(Self.text(grams: ingredient.grams))"
        let difference = ingredient.kilocalories(from: question.estimatedGrams)
        return difference == 0
            ? answered : "\(answered)（\(GoalText.signedKilocalories(difference))）"
    }

    public var offersChange: Bool {
        guard case .answered(_, let offersChange) = amount else { return false }
        return offersChange
    }

    public func acceptedGrams(typed: String) -> Double? {
        guard let ingredient = amount?.ingredient, let grams = DecimalText.value(typed: typed),
            AcceptedRange.ingredientQuantity.bounds.contains(ingredient.quantity(ofGrams: grams))
        else { return nil }
        return grams
    }

    private static func text(grams: Double) -> String {
        NutritionText.quantity(grams, unit: "g")
    }
}

extension AmountQuestionItem.Amount {
    fileprivate init?(
        _ ingredient: Ingredient, for question: AmountQuestion, isLatestMeal: Bool,
        offersEdits: Bool
    ) {
        if question.answer != nil {
            self = .answered(ingredient, offersChange: offersEdits)
        } else if isLatestMeal, offersEdits, ingredient.quantitySource == .estimated,
            ingredient.grams == question.estimatedGrams
        {
            self = .asked(ingredient)
        } else {
            return nil
        }
    }
}

extension Ingredient {
    fileprivate func kilocalories(from estimatedGrams: Double) -> Int {
        let perBasis = nutrients[.energyKcal] ?? 0
        return Int((perBasis * (grams - estimatedGrams) / nutrientSource.basisGrams).rounded())
    }
}
