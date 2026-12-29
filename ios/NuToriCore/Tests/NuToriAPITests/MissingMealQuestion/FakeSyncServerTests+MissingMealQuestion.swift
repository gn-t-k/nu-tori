import Foundation
import NuToriAPI
import NuToriTestSupport
import Testing

extension FakeSyncServerTests {
    @Suite("記録の無い日が多い食事の質問があるとき")
    struct MissingMealQuestionAsked {
        let questionId = UUID()

        func question(answer: SyncedMissingMealQuestion.Answer?) -> SyncChange {
            .missingMealQuestion(
                SyncedMissingMealQuestion(
                    id: questionId, slot: .lunch, askedOn: "2026-10-19", missingDayCount: 8,
                    answer: answer))
        }

        @Test("答えると、答えの入った質問を返すこと")
        func returnsAnswered() async throws {
            let client = FakeSyncServerTests.client(
                .init(
                    records: [question(answer: nil)], startedOn: FakeSyncServerTests.startedOn))
            _ = try await client.pushSyncWrites(
                [
                    .answerMissingMealQuestion(
                        writeId: UUID(), questionId: questionId, answer: .skipped)
                ], isFinalBatch: true, clientState: .fixture())

            let pulled = try await client.pullSyncChanges(
                afterSequence: 1, clientState: .fixture())

            guard case .pulled(let page) = pulled else {
                Issue.record("変更を受け取れていない")
                return
            }
            #expect(page.changes == [question(answer: .skipped)])
        }
    }
}
