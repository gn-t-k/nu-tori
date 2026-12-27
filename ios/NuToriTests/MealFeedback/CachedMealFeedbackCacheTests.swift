import Foundation
import NuToriCore
import SwiftData
import Testing

@testable import NuTori

@Suite("食後のフィードバックのキャッシュの行")
struct CachedMealFeedbackCacheTests {
    @Suite("設定を聞くフィードバックと、聞かないフィードバックを足したとき")
    @MainActor
    struct Filled {
        let store: SwiftDataSyncStore
        let cache: SwiftDataKeyedRecordCache<CachedMealFeedback>
        let asking: MealFeedback
        let plain: MealFeedback

        init() throws {
            store = try SwiftDataSyncStore(inMemory: true)
            cache = SwiftDataKeyedRecordCache<CachedMealFeedback>(
                context: store.container.mainContext)
            asking = MealFeedback(
                mealId: UUID(), body: "今日はあと約 1,400 kcal 使えます。", asksSetting: true)
            plain = MealFeedback(
                mealId: UUID(), body: "昼と合わせて 1,153 kcal です。", asksSetting: false)
            try cache.upsert(asking)
            try cache.upsert(plain)
            try cache.context.save()
        }

        @Test("足したフィードバックと同じものを読めること")
        func readsBackSameRecords() throws {
            #expect(Set(try cache.savedRecords()) == [asking, plain])
        }

        @Test("同じ食事のフィードバックを足すと、行を増やさず値が替わること")
        func replaces() throws {
            let revised = MealFeedback(
                mealId: asking.mealId, body: "脂質は目安の 8 割です。", asksSetting: false)

            try cache.upsert(revised)

            let saved = try cache.savedRecords()
            #expect(saved.count == 2)
            #expect(Set(saved) == [revised, plain])
        }

        @Test("食事の ID で消すと、その食事の行だけが無くなること")
        func removesById() throws {
            try cache.remove(id: asking.mealId)

            #expect(try cache.savedRecords() == [plain])
        }

        @Test("すべて消すと、行が無くなること")
        func removesAll() throws {
            try cache.removeAll()

            #expect(try cache.savedRecords().isEmpty)
        }
    }
}
