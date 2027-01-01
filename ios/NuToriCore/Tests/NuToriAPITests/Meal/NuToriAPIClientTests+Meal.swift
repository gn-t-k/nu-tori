import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("食事と推定の状態の同期")
    struct MealSync {
        static let mealId = "00000000-0000-4000-8000-0000000000f1"

        @Suite("食事を作る書き込みと消す書き込みを送るとき")
        struct PushingMealWrites {
            let createWriteId: UUID
            let deleteWriteId: UUID
            let transport: ClientTransportMock
            let client: NuToriAPIClient
            let writes: [SyncWrite]

            init() throws {
                createWriteId = try #require(
                    UUID(uuidString: "00000000-0000-4000-8000-0000000000a1"))
                deleteWriteId = try #require(
                    UUID(uuidString: "00000000-0000-4000-8000-0000000000a2"))
                writes = [
                    .createMeal(
                        writeId: createWriteId, meal: try .fixture(),
                        sentText: SyncedSentText(
                            id: try #require(
                                UUID(uuidString: "00000000-0000-4000-8000-0000000000d1")),
                            body: "ご飯は半分残した",
                            sentAt: Date(timeIntervalSince1970: 1_767_225_660),
                            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")))),
                    .deleteMeal(
                        writeId: deleteWriteId,
                        mealId: try #require(UUID(uuidString: MealSync.mealId))),
                ]
                transport = .ok(
                    json: """
                        {"results":[
                          {"writeId":"\(createWriteId.canonicalString)","result":"rejected","rejectionReason":"photo_already_used"},
                          {"writeId":"\(deleteWriteId.canonicalString)","result":"applied"}
                        ]}
                        """
                )
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: transport,
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test(
                "作る書き込みは食事の時刻・時差・送った時刻・タイムゾーン・入口・写真の並びと、添えた文の ID と本文と、写真の付いた会話を見せられる印を、消す書き込みは食事の ID を送ること"
            )
            func sendsMealWrites() async throws {
                _ = try await client.pushSyncWrites(
                    writes, isFinalBatch: true, clientState: .fixture())

                let sent = try #require(transport.requests.first)
                #expect(
                    try PushSyncWritesPayload(sentBody: sent.body).writes == [
                        .createMeal(
                            .init(
                                id: "00000000-0000-4000-8000-0000000000a1",
                                _type: .createMeal,
                                meal: .init(
                                    id: MealSync.mealId,
                                    eatenAt: 1_767_225_600_123,
                                    eatenAtUtcOffsetSeconds: 32_400,
                                    sentAt: 1_767_225_660_000,
                                    sentTimeZone: "Asia/Tokyo",
                                    entryMethod: "picked",
                                    photos: [
                                        .init(id: "00000000-0000-4000-8000-0000000000c1"),
                                        .init(id: "00000000-0000-4000-8000-0000000000c2"),
                                    ]
                                ),
                                sentText: .init(
                                    id: "00000000-0000-4000-8000-0000000000d1",
                                    body: "ご飯は半分残した"
                                ),
                                showsPhotoConversations: true)
                        ),
                        .deleteMeal(
                            .init(
                                id: "00000000-0000-4000-8000-0000000000a2", _type: .deleteMeal,
                                mealId: MealSync.mealId)),
                    ])
            }

            @Test("食事で足した受け付けなかった理由を読むこと")
            func readsMealRejectionReason() async throws {
                let result = try await client.pushSyncWrites(
                    writes, isFinalBatch: true, clientState: .fixture())

                guard case .pushed(let results) = result else {
                    Issue.record("結果が返っていない: \(result)")
                    return
                }
                #expect(results.map(\.outcome) == [.rejected(.photoAlreadyUsed), .applied])
            }
        }

        @Suite("文を添えて選んだ写真の食事が届いたとき")
        struct PullingPickedMealWithText {
            @Test("入口を選んだ写真にし、添えた文の ID を持つこと")
            func keepsSentText() async throws {
                let id = MealSync.mealId
                let sentTextId = try #require(
                    UUID(uuidString: "00000000-0000-4000-8000-0000000000d1"))
                let client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(
                        json: """
                            {"changes":[
                              {"sequence":1,"kind":"meal","recordId":"\(id)",
                               "record":{"id":"\(id)","eatenAt":1767225600123,"eatenAtUtcOffsetSeconds":32400,
                                 "sentAt":1767225660000,"sentTimeZone":"Asia/Tokyo","entryMethod":"picked",
                                 "sentTextId":"\(sentTextId.canonicalString)",
                                 "photos":[{"id":"00000000-0000-4000-8000-0000000000c1"},{"id":"00000000-0000-4000-8000-0000000000c2"}]}}
                            ],"hasMore":false,"nextAfterSequence":1,"startedOn":"2026-09-29"}
                            """
                    ),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )

                let result = try await client.pullSyncChanges(
                    afterSequence: 0, clientState: .fixture())

                #expect(
                    result
                        == .pulled(
                            SyncChangesPage(
                                changes: [
                                    .meal(
                                        try .fixture(entryMethod: .picked(sentTextId: sentTextId)))
                                ],
                                hasMore: false,
                                nextAfterSequence: 1,
                                startedOn: "2026-09-29"
                            )))
            }
        }

        @Suite("食事と推定の状態の変更を取りに行ったとき")
        struct PullingMealChanges {
            let client: NuToriAPIClient

            init() {
                let id = MealSync.mealId
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(
                        json: """
                            {"changes":[
                              {"sequence":1,"kind":"meal","recordId":"\(id)",
                               "record":{"id":"\(id)","eatenAt":1767225600123,"eatenAtUtcOffsetSeconds":32400,
                                 "sentAt":1767225660000,"sentTimeZone":"Asia/Tokyo","entryMethod":"captured",
                                 "sentTextId":"00000000-0000-4000-8000-0000000000d1",
                                 "photos":[{"id":"00000000-0000-4000-8000-0000000000c1"},{"id":"00000000-0000-4000-8000-0000000000c2"}]}},
                              {"sequence":2,"kind":"meal_estimation_status","recordId":"\(id)",
                               "record":{"mealId":"\(id)","status":"deferred_to_next_day"}},
                              {"sequence":3,"kind":"meal_estimation_status","recordId":"\(id)",
                               "record":{"mealId":"\(id)","status":"archived"}},
                              {"sequence":4,"kind":"meal","recordId":"\(id)",
                               "record":{"id":"\(id)","eatenAt":1767225600123,"eatenAtUtcOffsetSeconds":32400,
                                 "sentAt":1767225660000,"sentTimeZone":"Asia/Tokyo","entryMethod":"drawn","photos":[]}},
                              {"sequence":5,"kind":"meal_deletion","recordId":"\(id)","record":{}},
                              {"sequence":6,"kind":"meal_estimation_status_deletion","recordId":"\(id)","record":{}},
                              {"sequence":7,"kind":"meal_feedback","recordId":"\(id)",
                               "record":{"mealId":"\(id)","body":"今日はあと約 1,400 kcal 使えます。","asksSetting":true}},
                              {"sequence":8,"kind":"meal_feedback","recordId":"\(id)",
                               "record":{"mealId":"\(id)"}},
                              {"sequence":9,"kind":"meal_feedback_deletion","recordId":"\(id)","record":{}}
                            ],"hasMore":false,"nextAfterSequence":9,"startedOn":"2026-09-29"}
                            """
                    ),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("食事・推定の状態・ひとこと・それぞれの削除の印を解き、知らない状態と入口と中身の足りないひとことは読み飛ばせる形で返すこと")
            func returnsMealChanges() async throws {
                let result = try await client.pullSyncChanges(
                    afterSequence: 0, clientState: .fixture())

                let mealId = try #require(UUID(uuidString: MealSync.mealId))
                let sentTextId = try #require(
                    UUID(uuidString: "00000000-0000-4000-8000-0000000000d1"))
                #expect(
                    result
                        == .pulled(
                            SyncChangesPage(
                                changes: [
                                    .meal(
                                        try .fixture(
                                            entryMethod: .captured(sentTextId: sentTextId))),
                                    .mealEstimationStatus(
                                        SyncedMealEstimationStatus(
                                            mealId: mealId, status: .deferredToNextDay)),
                                    .unknown(kind: "meal_estimation_status"),
                                    .unknown(kind: "meal"),
                                    .mealDeletion(mealId: mealId),
                                    .mealEstimationStatusDeletion(mealId: mealId),
                                    .mealFeedback(
                                        SyncedMealFeedback(
                                            mealId: mealId,
                                            body: "今日はあと約 1,400 kcal 使えます。",
                                            asksSetting: true)),
                                    .unknown(kind: "meal_feedback"),
                                    .mealFeedbackDeletion(mealId: mealId),
                                ],
                                hasMore: false,
                                nextAfterSequence: 9,
                                startedOn: "2026-09-29"
                            )))
            }
        }
    }
}
