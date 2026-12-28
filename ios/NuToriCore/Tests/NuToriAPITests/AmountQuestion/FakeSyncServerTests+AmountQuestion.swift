import Foundation
import NuToriAPI
import NuToriTestSupport
import Testing

extension FakeSyncServerTests {
    @Suite("主食の量の質問があるとき")
    struct AmountQuestionAsked {
        let meal: SyncedMeal
        let ingredientId = UUID()

        init() throws {
            meal = try .fixture()
        }

        func question(mealId: UUID, answer: SyncedAmountQuestion.Answer?) -> SyncedAmountQuestion {
            SyncedAmountQuestion(
                mealId: mealId, ingredientId: ingredientId, subject: "ご飯", estimatedGrams: 200,
                choices: [.init(label: "大盛り", grams: 300)], answer: answer)
        }

        func changes(
            after writes: [SyncWrite], records: [SyncChange]
        ) async throws -> [SyncChange] {
            let client = FakeSyncServerTests.client(
                .init(records: records, startedOn: FakeSyncServerTests.startedOn))
            _ = try await client.pushSyncWrites(
                writes, isFinalBatch: true, clientState: .fixture())
            let pulled = try await client.pullSyncChanges(
                afterSequence: records.count, clientState: .fixture())
            guard case .pulled(let page) = pulled else { return [] }
            return page.changes
        }

        @Test("初めての量を答えると、答えの入った質問だけを返すこと")
        func returnsAnswered() async throws {
            let changes = try await changes(
                after: [.answerAmountQuestion(writeId: UUID(), mealId: meal.id, grams: 300)],
                records: [.amountQuestion(question(mealId: meal.id, answer: nil))])

            #expect(
                changes == [
                    .amountQuestion(
                        question(
                            mealId: meal.id, answer: .init(grams: 300, rememberedNoteId: nil)))
                ])
        }

        @Test("前の食事と同じ量を答えると、覚えたことと、それを指す質問を返すこと")
        func remembersRepeatedAnswer() async throws {
            let changes = try await changes(
                after: [.answerAmountQuestion(writeId: UUID(), mealId: meal.id, grams: 300)],
                records: [
                    .amountQuestion(
                        question(
                            mealId: UUID(), answer: .init(grams: 300, rememberedNoteId: nil))),
                    .amountQuestion(question(mealId: meal.id, answer: nil)),
                ])

            try #require(changes.count == 2)
            guard case .personalNote(let note) = changes[0] else {
                Issue.record("覚えたことが先に届いていない")
                return
            }
            #expect(note.body == "ご飯は 300 g")
            #expect(
                changes[1]
                    == .amountQuestion(
                        question(
                            mealId: meal.id, answer: .init(grams: 300, rememberedNoteId: note.id))))
        }

        @Test("食事を消すと、食事と質問の削除の印を返すこと")
        func deletesQuestionWithMeal() async throws {
            let changes = try await changes(
                after: [.deleteMeal(writeId: UUID(), mealId: meal.id)],
                records: [
                    .meal(meal), .amountQuestion(question(mealId: meal.id, answer: nil)),
                ])

            #expect(
                changes == [
                    .mealDeletion(mealId: meal.id), .amountQuestionDeletion(mealId: meal.id),
                ])
        }
    }
}
