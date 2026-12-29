import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedMissingMealQuestion {
    @Attribute(.unique) var questionId: UUID
    var slot: String
    var askedDay: String
    var missingDayCount: Int
    var answer: String?

    init(_ question: MissingMealQuestion) {
        questionId = question.id
        slot = question.slot.rawValue
        askedDay = question.askedDay.yearMonthDay
        missingDayCount = question.missingDayCount
        answer = question.answer?.rawValue
    }

    func apply(_ question: MissingMealQuestion) {
        slot = question.slot.rawValue
        askedDay = question.askedDay.yearMonthDay
        missingDayCount = question.missingDayCount
        answer = question.answer?.rawValue
    }
}
