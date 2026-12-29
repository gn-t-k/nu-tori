import Foundation
import NuToriCore
import SwiftData

extension CachedMissingMealQuestion: KeyedCacheRow {
    nonisolated static func id(of record: MissingMealQuestion) -> UUID {
        record.id
    }

    nonisolated static func find(id: UUID, in context: ModelContext) throws
        -> CachedMissingMealQuestion?
    {
        var descriptor = FetchDescriptor<CachedMissingMealQuestion>(
            predicate: #Predicate { $0.questionId == id })
        descriptor.fetchLimit = 1
        return try context.fetch(descriptor).first
    }

    nonisolated func record() -> MissingMealQuestion? {
        guard let slot = MealSlot(rawValue: slot),
            let askedDay = CalendarDay(yearMonthDay: askedDay)
        else { return nil }
        return MissingMealQuestion(
            id: questionId, slot: slot, askedDay: askedDay, missingDayCount: missingDayCount,
            answer: answer.flatMap(MissingMealQuestion.Answer.init(rawValue:)))
    }
}
