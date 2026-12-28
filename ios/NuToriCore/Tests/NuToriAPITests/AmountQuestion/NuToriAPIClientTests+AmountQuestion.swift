import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("主食の量の質問の同期")
    struct AmountQuestionSync {
        static let mealId = "00000000-0000-4000-8000-0000000000a1"
        static let ingredientId = "00000000-0000-4000-8000-0000000000b1"
        static let noteId = "00000000-0000-4000-8000-0000000000c1"

        static func client(_ transport: ClientTransportMock) -> NuToriAPIClient {
            NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!, transport: transport,
                appBuildGate: .sample, sessionToken: { "session-1" })
        }

        @Suite("質問の変更を取りに行ったとき")
        struct PullingChanges {
            let client: NuToriAPIClient

            init() {
                let question = """
                    "mealId":"\(AmountQuestionSync.mealId)",
                    "ingredientId":"\(AmountQuestionSync.ingredientId)","subject":"ご飯",
                    "estimatedGrams":200,
                    "choices":[{"label":"軽め","grams":150},{"label":"大盛り","grams":300}]
                    """
                let recordId = #""recordId":"\#(AmountQuestionSync.mealId)""#
                client = AmountQuestionSync.client(
                    .ok(
                        json: """
                            {"changes":[
                              {"sequence":1,"kind":"amount_question",\(recordId),
                               "record":{\(question)}},
                              {"sequence":2,"kind":"amount_question",\(recordId),
                               "record":{\(question),"answeredGrams":300}},
                              {"sequence":3,"kind":"amount_question",\(recordId),
                               "record":{\(question),"answeredGrams":300,
                                 "rememberedNoteId":"\(AmountQuestionSync.noteId)"}},
                              {"sequence":4,"kind":"amount_question",\(recordId),
                               "record":{"mealId":"\(AmountQuestionSync.mealId)"}},
                              {"sequence":5,"kind":"amount_question_deletion",\(recordId),"record":{}}
                            ],"hasMore":false,"nextAfterSequence":5,"startedOn":"2026-09-29"}
                            """))
            }

            @Test("答える前・答えたあと・覚えたあとの質問と削除の印を解き、中身の足りない質問は読み飛ばせる形で返すこと")
            func returnsChanges() async throws {
                let result = try await client.pullSyncChanges(
                    afterSequence: 0, clientState: .fixture())

                let mealId = try #require(UUID(uuidString: AmountQuestionSync.mealId))
                let ingredientId = try #require(UUID(uuidString: AmountQuestionSync.ingredientId))
                let noteId = try #require(UUID(uuidString: AmountQuestionSync.noteId))
                let answers: [SyncedAmountQuestion.Answer?] = [
                    nil, .init(grams: 300, rememberedNoteId: nil),
                    .init(grams: 300, rememberedNoteId: noteId),
                ]
                #expect(
                    result
                        == .pulled(
                            SyncChangesPage(
                                changes: answers.map {
                                    .amountQuestion(
                                        SyncedAmountQuestion(
                                            mealId: mealId, ingredientId: ingredientId,
                                            subject: "ご飯", estimatedGrams: 200,
                                            choices: [
                                                .init(label: "軽め", grams: 150),
                                                .init(label: "大盛り", grams: 300),
                                            ],
                                            answer: $0))
                                } + [
                                    .unknown(kind: "amount_question"),
                                    .amountQuestionDeletion(mealId: mealId),
                                ],
                                hasMore: false, nextAfterSequence: 5, startedOn: "2026-09-29")))
            }
        }

        @Suite("量を答える書き込みを送るとき")
        struct Answering {
            let writeId: UUID
            let mealId: UUID
            let transport: ClientTransportMock
            let client: NuToriAPIClient

            init() throws {
                writeId = UUID()
                mealId = try #require(UUID(uuidString: AmountQuestionSync.mealId))
                transport = .sync()
                client = AmountQuestionSync.client(transport)
            }

            @Test("食事の ID と量だけを載せて送ること")
            func sendsMealIdAndGrams() async throws {
                _ = try await client.pushSyncWrites(
                    [.answerAmountQuestion(writeId: writeId, mealId: mealId, grams: 300)],
                    isFinalBatch: true, clientState: .fixture())

                let sent = try #require(transport.requests.first)
                #expect(
                    try PushSyncWritesPayload(sentBody: sent.body).writes == [
                        .answerAmountQuestion(
                            .init(
                                id: writeId.canonicalString, _type: .answerAmountQuestion,
                                mealId: AmountQuestionSync.mealId, grams: 300))
                    ])
            }
        }
    }
}
