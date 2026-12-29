import Foundation
import NuToriCore
import SwiftData
import Testing

@testable import NuTori

@Suite("記録の無い日が多い食事の質問のキャッシュの行")
@MainActor
struct CachedMissingMealQuestionCacheTests {
    let store: SwiftDataSyncStore
    let cache: SwiftDataKeyedRecordCache<CachedMissingMealQuestion>
    let lunch = Self.question(id: UUID(), slot: .lunch, answer: nil)
    let dinner = Self.question(id: UUID(), slot: .dinner, answer: .skipped)

    static func question(
        id: UUID, slot: MealSlot, answer: MissingMealQuestion.Answer?
    ) -> MissingMealQuestion {
        MissingMealQuestion(
            id: id, slot: slot, askedDay: CalendarDay(year: 2026, month: 10, day: 19),
            missingDayCount: 8, answer: answer)
    }

    init() throws {
        store = try SwiftDataSyncStore(inMemory: true)
        cache = SwiftDataKeyedRecordCache(context: store.container.mainContext)
        try cache.upsert(lunch)
        try cache.upsert(dinner)
        try cache.context.save()
    }

    @Test("食事・聞いた日・無い日の数・答えを保って読めること")
    func readsBackSameRecords() throws {
        #expect(Set(try cache.savedRecords()) == [lunch, dinner])
    }

    @Test("同じ質問を足すと、行を増やさず答えが入ること")
    func replaces() throws {
        let answered = Self.question(id: lunch.id, slot: .lunch, answer: .forgotten)

        try cache.upsert(answered)

        #expect(Set(try cache.savedRecords()) == [answered, dinner])
    }

    @Test("選んでいないに戻した質問を足すと、答えが外れること")
    func clearsAnswer() throws {
        let cleared = Self.question(id: dinner.id, slot: .dinner, answer: nil)

        try cache.upsert(cleared)

        #expect(Set(try cache.savedRecords()) == [lunch, cleared])
    }
}
