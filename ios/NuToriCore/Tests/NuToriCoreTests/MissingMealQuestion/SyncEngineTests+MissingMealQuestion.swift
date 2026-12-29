import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("記録の無い日が多い食事の質問に答える")
    struct AnswerMissingMealQuestion {
        let store: SyncBoxMock<RecordCacheMock>
        let transport = ClientTransportMock.sync()
        let engine: SyncEngine
        let question = MissingMealQuestionTests.question(.lunch, answer: .skipped)

        init() throws {
            store = try .ok()
            store.cache.missingMealQuestionCache.upsert(question)
            engine = .fixture(store: store, transport: transport)
        }

        @Test("選び直した答えをその場でキャッシュに当て、次の同期で送ること")
        func appliesAndSends() async throws {
            let outcome = try await engine.apply(
                .answerMissingMealQuestion(question, .forgotten), in: .gmt)

            #expect(outcome == .written(recordCount: 1))
            #expect(store.cache.missingMealQuestionCache.all().map(\.answer) == [.forgotten])
            try await expectSent(.forgotten)
        }

        @Test("選んでいないに戻すと、答えをキャッシュから外し、答えの無い書き込みを送ること")
        func clearsAndSends() async throws {
            let outcome = try await engine.apply(
                .answerMissingMealQuestion(question, nil), in: .gmt)

            #expect(outcome == .written(recordCount: 1))
            #expect(store.cache.missingMealQuestionCache.all().map(\.answer) == [nil])
            try await expectSent(nil)
        }

        @Test("今と同じ答えなら、何も書かないこと")
        func ignoresSameAnswer() async throws {
            let outcome = try await engine.apply(
                .answerMissingMealQuestion(question, .skipped), in: .gmt)

            #expect(outcome == .unwritten)
            #expect(store.entries.isEmpty)
        }

        private func expectSent(_ answer: SyncedMissingMealQuestion.Answer?) async throws {
            _ = try await engine.sync()
            let writes = try transport.pushBodies.flatMap(\.writes)
            try #require(writes.count == 1)
            #expect(
                writes == [
                    .answerMissingMealQuestion(
                        writeId: writes[0].writeId, questionId: question.id, answer: answer)
                ])
        }
    }
}
