import Foundation
import NuToriCore
import SwiftData
import Testing

@testable import NuTori

@Suite("主食の量の質問のキャッシュの行")
struct CachedAmountQuestionCacheTests {
    static func question(mealId: UUID, answer: AmountQuestion.Answer?) -> AmountQuestion {
        AmountQuestion(
            mealId: mealId, ingredientId: UUID(), subject: "ご飯", estimatedGrams: 200,
            choices: [.init(label: "軽め", grams: 150), .init(label: "大盛り", grams: 300)],
            answer: answer)
    }

    @Suite("まだ答えていない質問と、答えて覚えた質問を足したとき")
    @MainActor
    struct Filled {
        let store: SwiftDataSyncStore
        let cache: SwiftDataKeyedRecordCache<CachedAmountQuestion>
        let asked = CachedAmountQuestionCacheTests.question(mealId: UUID(), answer: nil)
        let remembered = CachedAmountQuestionCacheTests.question(
            mealId: UUID(), answer: .init(grams: 300, rememberedNoteId: UUID()))

        init() throws {
            store = try SwiftDataSyncStore(inMemory: true)
            cache = SwiftDataKeyedRecordCache(context: store.container.mainContext)
            try cache.upsert(asked)
            try cache.upsert(remembered)
            try cache.context.save()
        }

        @Test("選ぶ量の並びと答えを保って読めること")
        func readsBackSameRecords() throws {
            #expect(Set(try cache.savedRecords()) == [asked, remembered])
        }

        @Test("同じ食事の質問を足すと、行を増やさず答えが入ること")
        func replaces() throws {
            let answered = AmountQuestion(
                mealId: asked.mealId, ingredientId: asked.ingredientId, subject: asked.subject,
                estimatedGrams: asked.estimatedGrams, choices: asked.choices,
                answer: .init(grams: 150, rememberedNoteId: nil))

            try cache.upsert(answered)

            #expect(Set(try cache.savedRecords()) == [answered, remembered])
        }

        @Test("食事の ID で消すと、その食事の行だけが無くなること")
        func removesById() throws {
            try cache.remove(id: asked.mealId)

            #expect(try cache.savedRecords() == [remembered])
        }
    }
}
