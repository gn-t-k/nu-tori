import Foundation
import NuToriAPI
import NuToriCore
import Testing

@Suite("食後のフィードバックの同期の形")
struct MealFeedbackSyncingTests {
    @Suite("取りに行った変更をキャッシュに当てるとき")
    struct Applying {
        let syncing = MealFeedbackSyncing()
        let cache = MemoryKeyedRecordCache<MealFeedback, UUID>(id: \.mealId)
        let kept: MealFeedback
        let removed: MealFeedback

        init() throws {
            kept = MealFeedback(mealId: UUID(), body: "残すひとこと", asksSetting: true)
            removed = MealFeedback(mealId: UUID(), body: "消すひとこと", asksSetting: false)
            try syncing.apply(
                [kept, removed].map {
                    .mealFeedback(
                        .init(mealId: $0.mealId, body: $0.body, asksSetting: $0.asksSetting))
                }, to: cache)
        }

        @Test("食事が無くても、届いたひとことが食事の ID ごとにキャッシュに入ること")
        func storesArrived() {
            #expect(Set(cache.all()) == [kept, removed])
        }

        @Test("削除の印のひとことが消え、キャッシュに無いものの削除の印は読み飛ばすこと")
        func removesMarkedAndSkipsMissing() throws {
            try syncing.apply(
                [
                    .mealFeedbackDeletion(mealId: removed.mealId),
                    .mealFeedbackDeletion(mealId: UUID()),
                ], to: cache)

            #expect(cache.all() == [kept])
        }

        @Test("食事の削除の印は、ひとことを消さないこと")
        func skipsMealDeletion() throws {
            try syncing.apply([.mealDeletion(mealId: kept.mealId)], to: cache)

            #expect(cache.all().count == 2)
        }

        @Test("空にすると、ひとことがキャッシュから無くなること")
        func erases() throws {
            try syncing.erase(cache)

            #expect(cache.all().isEmpty)
        }
    }
}
