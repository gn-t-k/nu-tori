import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("記録の無い日が多い食事の質問の同期")
    struct MissingMealQuestionSync {
        static let questionId = "00000000-0000-4000-8000-0000000000a1"

        static func client(_ transport: ClientTransportMock) -> NuToriAPIClient {
            NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!, transport: transport,
                appBuildGate: .sample, sessionToken: { "session-1" })
        }

        @Test("答える前と答えたあとの質問を解き、知らない食事の質問は読み飛ばせる形で返すこと")
        func returnsChanges() async throws {
            let recordId = #""recordId":"\#(Self.questionId)""#
            let question = """
                "id":"\(Self.questionId)","askedOn":"2026-10-19","missingDayCount":8
                """
            let client = Self.client(
                .ok(
                    json: """
                        {"changes":[
                          {"sequence":1,"kind":"missing_meal_question",\(recordId),
                           "record":{\(question),"slot":"lunch"}},
                          {"sequence":2,"kind":"missing_meal_question",\(recordId),
                           "record":{\(question),"slot":"lunch","answer":"forgotten"}},
                          {"sequence":3,"kind":"missing_meal_question",\(recordId),
                           "record":{\(question),"slot":"supper"}}
                        ],"hasMore":false,"nextAfterSequence":3,"startedOn":"2026-09-29"}
                        """))

            let result = try await client.pullSyncChanges(
                afterSequence: 0, clientState: .fixture())

            let id = try #require(UUID(uuidString: Self.questionId))
            let answers: [SyncedMissingMealQuestion.Answer?] = [nil, .forgotten]
            #expect(
                result
                    == .pulled(
                        SyncChangesPage(
                            changes: answers.map {
                                .missingMealQuestion(
                                    SyncedMissingMealQuestion(
                                        id: id, slot: .lunch, askedOn: "2026-10-19",
                                        missingDayCount: 8, answer: $0))
                            } + [.unknown(kind: "missing_meal_question")],
                            hasMore: false, nextAfterSequence: 3, startedOn: "2026-09-29")))
        }

        @Test("答えを載せて送り、選んでいないに戻すときは答えを省くこと")
        func sendsAnswer() async throws {
            let writeId = UUID()
            let questionId = try #require(UUID(uuidString: Self.questionId))
            let transport = ClientTransportMock.sync()

            _ = try await Self.client(transport).pushSyncWrites(
                [
                    .answerMissingMealQuestion(
                        writeId: writeId, questionId: questionId, answer: .skipped),
                    .answerMissingMealQuestion(
                        writeId: writeId, questionId: questionId, answer: nil),
                ],
                isFinalBatch: true, clientState: .fixture())

            let sent = try #require(transport.requests.first)
            #expect(
                try PushSyncWritesPayload(sentBody: sent.body).writes == [
                    .answerMissingMealQuestion(
                        .init(
                            id: writeId.canonicalString, _type: .answerMissingMealQuestion,
                            questionId: Self.questionId, answer: .skipped)),
                    .answerMissingMealQuestion(
                        .init(
                            id: writeId.canonicalString, _type: .answerMissingMealQuestion,
                            questionId: Self.questionId, answer: nil)),
                ])
        }
    }
}
