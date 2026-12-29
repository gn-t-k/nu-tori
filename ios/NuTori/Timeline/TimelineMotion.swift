import NuToriCore
import SwiftUI

enum TimelineMotion {
    static let animation: Animation = .smooth(duration: 0.35)

    struct Key: Equatable {
        fileprivate let items: [ItemKey]
        fileprivate let hasGoal: Bool
        fileprivate let asksFirstMeal: Bool
        fileprivate let amountQuestions: [UUID: AmountQuestionItem]
    }

    fileprivate struct ItemKey: Equatable {
        let id: String
        let meals: [MealKey]
        let replyLine: SentTextBubble.ReplyLine?
        let feedbackPrompt: MealFeedbackItem.Prompt?
        let personalNoteLines: [PersonalNoteReadingItem.Line]
        let missingMealAnswer: MissingMealQuestion.Answer?
    }

    fileprivate struct MealKey: Equatable {
        let id: UUID
        let state: MealCardState
    }

    static func key(
        of days: [Timeline.Day], hasGoal: Bool, asksFirstMeal: Bool,
        amountQuestions: [UUID: AmountQuestionItem]
    ) -> Key {
        Key(
            items: days.suffix(2).flatMap(itemKeys), hasGoal: hasGoal,
            asksFirstMeal: asksFirstMeal, amountQuestions: amountQuestions)
    }

    private static func itemKeys(of day: Timeline.Day) -> [ItemKey] {
        day.items.compactMap { item in
            switch role(of: item) {
            case .ownRecord(let record):
                ItemKey(
                    id: item.id, meals: meals(of: record), replyLine: replyLine(of: record),
                    feedbackPrompt: nil, personalNoteLines: [], missingMealAnswer: nil)
            case .mealFeedback(let feedback):
                ItemKey(
                    id: item.id, meals: [], replyLine: nil, feedbackPrompt: feedback.prompt,
                    personalNoteLines: [], missingMealAnswer: nil)
            case .personalNoteReading(let reading):
                ItemKey(
                    id: item.id, meals: [], replyLine: nil, feedbackPrompt: nil,
                    personalNoteLines: reading.lines, missingMealAnswer: nil)
            case .missingMealQuestion(let question):
                ItemKey(
                    id: item.id, meals: [], replyLine: nil, feedbackPrompt: nil,
                    personalNoteLines: [], missingMealAnswer: question.answer)
            case .answerableNotice, .still:
                nil
            }
        }
    }

    private static func meals(of record: OwnRecord) -> [MealKey] {
        let cards: [MealCard] =
            switch record {
            case .weight: []
            case .meal(let card): [card]
            case .sentText(let bubble): bubble.meals
            }
        return cards.map { MealKey(id: $0.meal.id, state: $0.state) }
    }

    private static func replyLine(of record: OwnRecord) -> SentTextBubble.ReplyLine? {
        switch record {
        case .weight, .meal: nil
        case .sentText(let bubble): bubble.replyLine
        }
    }

    static func transition(for item: Timeline.Item, reduceMotion: Bool) -> AnyTransition {
        switch role(of: item) {
        case .ownRecord(let kind):
            guard !reduceMotion else { return .opacity }
            return .asymmetric(
                insertion: .opacity.combined(with: insertion(of: kind)), removal: .opacity)
        case .answerableNotice:
            return .asymmetric(
                insertion: .identity,
                removal: reduceMotion ? .opacity : .opacity.combined(with: .scale(scale: 0.97)))
        case .mealFeedback, .personalNoteReading, .missingMealQuestion:
            return .opacity
        case .still:
            return .identity
        }
    }

    private static func insertion(of kind: OwnRecord) -> AnyTransition {
        switch kind {
        case .weight: .scale(scale: 0.97, anchor: .bottomTrailing)
        case .meal: .scale(scale: 0.98, anchor: .bottomTrailing)
        case .sentText: .offset(y: 16).combined(with: .scale(scale: 0.97, anchor: .bottomTrailing))
        }
    }

    private enum Role {
        case ownRecord(OwnRecord)
        case answerableNotice
        case mealFeedback(MealFeedbackItem)
        case personalNoteReading(PersonalNoteReadingItem)
        case missingMealQuestion(MissingMealQuestion)
        case still
    }

    private enum OwnRecord {
        case weight
        case meal(MealCard)
        case sentText(SentTextBubble)
    }

    private static func role(of item: Timeline.Item) -> Role {
        switch item {
        case .weightRecord: .ownRecord(.weight)
        case .meal(let card): .ownRecord(.meal(card))
        case .sentText(let bubble): .ownRecord(.sentText(bubble))
        case .notice: .answerableNotice
        case .mealFeedback(let feedback): .mealFeedback(feedback)
        case .personalNoteReading(let reading): .personalNoteReading(reading)
        case .missingMealQuestion(let question): .missingMealQuestion(question)
        case .rejectedWeightLine, .rejectedMealLine, .goalSetupNotice, .weeklyReviewCard,
            .dailyGuideChangeNotice, .goalNotice, .rejectedSentTextLine, .reply,
            .subscriptionNotice, .reminderGuide, .appStoreRatingGuide:
            .still
        }
    }
}
