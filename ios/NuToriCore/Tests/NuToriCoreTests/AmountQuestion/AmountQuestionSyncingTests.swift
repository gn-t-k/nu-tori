import Foundation
import NuToriAPI
import NuToriCore
import Testing

@Suite("主食の量の質問の同期の形")
struct AmountQuestionSyncingTests {
    @Suite("取りに行った変更をキャッシュに当てるとき")
    struct Applying {
        let syncing = AmountQuestionSyncing()
        let cache = MemoryKeyedRecordCache<AmountQuestion, UUID>(id: \.mealId)
        let mealId = UUID()
        let ingredientId = UUID()
        let noteId = UUID()

        init() throws {
            try syncing.apply(
                [
                    .amountQuestion(
                        .init(
                            mealId: mealId, ingredientId: ingredientId, subject: "ご飯",
                            estimatedGrams: 200, choices: [.init(label: "大盛り", grams: 300)],
                            answer: .init(grams: 300, rememberedNoteId: noteId)))
                ], to: cache)
        }

        @Test("届いた質問が、答えと覚えたことまで、食事の ID でキャッシュに入ること")
        func storesArrived() {
            #expect(
                cache.all() == [
                    AmountQuestion(
                        mealId: mealId, ingredientId: ingredientId, subject: "ご飯",
                        estimatedGrams: 200, choices: [.init(label: "大盛り", grams: 300)],
                        answer: .init(grams: 300, rememberedNoteId: noteId))
                ])
        }

        @Test("削除の印の質問が消え、キャッシュに無いものの削除の印は読み飛ばすこと")
        func removesMarkedAndSkipsMissing() throws {
            try syncing.apply([.amountQuestionDeletion(mealId: UUID())], to: cache)
            #expect(cache.all().count == 1)

            try syncing.apply([.amountQuestionDeletion(mealId: mealId)], to: cache)
            #expect(cache.all().isEmpty)
        }

        @Test("空にすると、質問がキャッシュから無くなること")
        func erases() throws {
            try syncing.erase(cache)

            #expect(cache.all().isEmpty)
        }
    }

    @Suite("答えをサーバーが受け付けなかったとき")
    struct Rejected {
        let syncing = AmountQuestionSyncing()
        let mealId = UUID()
        let entry: PendingEntry

        init() throws {
            entry = try PendingAmountQuestionWrite(
                writeId: UUID(), enqueuedAt: Date(timeIntervalSince1970: 1_790_046_700),
                write: .answer(mealId: mealId, grams: 300)
            ).entry()
        }

        @Test("サーバーに質問が無ければ、端末の質問も消し、断りの行は残さないこと")
        func removesAbsent() throws {
            let rejection = try syncing.rejection(
                of: entry, reason: .recordNotFound, current: .absent, shown: .none)

            #expect(
                rejection
                    == KindRejection(
                        rejectedWrite: nil,
                        removingChanges: [.amountQuestionDeletion(mealId: mealId)]))
        }

        @Test("ほかの理由なら、何も消さず、断りの行も残さないこと")
        func keepsOtherwise() throws {
            let rejection = try syncing.rejection(
                of: entry, reason: .outOfRange, current: nil, shown: .none)

            #expect(rejection == .none)
        }
    }
}
