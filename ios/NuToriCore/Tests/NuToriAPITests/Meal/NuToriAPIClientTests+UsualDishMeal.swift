import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("いつもの料理から食事を作る書き込みの同期")
    struct UsualDishMealSync {
        @Suite("いつもの料理から食事を作る書き込みを送るとき")
        struct PushingUsualDishMeal {
            let writeId: UUID
            let transport: ClientTransportMock
            let client: NuToriAPIClient

            init() throws {
                writeId = try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000a1"))
                transport = .ok(
                    json: """
                        {"results":[
                          {"writeId":"\(writeId.canonicalString)","result":"rejected","rejectionReason":"source_changed",
                           "current":{"status":"deleted","change":{"kind":"meal_deletion","recordId":"\(MealSync.mealId)","record":{}}}}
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

            @Test("食事の時刻・時差・送った時刻・タイムゾーンと、写しに振った ID と元の ID の対を送り、入口と写す中身は送らないこと")
            func sendsCopyPairs() async throws {
                _ = try await client.pushSyncWrites(
                    [.createUsualDishMeal(writeId: writeId, meal: try .fixture())],
                    isFinalBatch: true, clientState: .fixture())

                let sent = try #require(transport.requests.first)
                #expect(
                    try PushSyncWritesPayload(sentBody: sent.body).writes == [
                        .createUsualDishMeal(
                            .init(
                                id: "00000000-0000-4000-8000-0000000000a1",
                                _type: .createUsualDishMeal,
                                meal: .init(
                                    id: MealSync.mealId,
                                    eatenAt: 1_767_225_600_123,
                                    eatenAtUtcOffsetSeconds: 32_400,
                                    sentAt: 1_767_225_600_123,
                                    sentTimeZone: "Asia/Tokyo"),
                                dishes: [
                                    .init(
                                        dishId: "00000000-0000-4000-8000-0000000000d1",
                                        sourceDishId: "00000000-0000-4000-8000-0000000000d2",
                                        ingredients: [
                                            .init(
                                                ingredientId:
                                                    "00000000-0000-4000-8000-0000000000e1",
                                                sourceIngredientId:
                                                    "00000000-0000-4000-8000-0000000000e2")
                                        ])
                                ]))
                    ])
            }

            @Test("元が変わっていたという受け付けなかった理由と、削除の印の今の値を読むこと")
            func readsSourceChanged() async throws {
                let result = try await client.pushSyncWrites(
                    [.createUsualDishMeal(writeId: writeId, meal: try .fixture())],
                    isFinalBatch: true, clientState: .fixture())

                guard case .pushed(let results) = result else {
                    Issue.record("結果が返っていない: \(result)")
                    return
                }
                #expect(
                    results == [
                        SyncWriteResult(
                            writeId: writeId, outcome: .rejected(.sourceChanged),
                            current: .deleted(
                                .mealDeletion(
                                    mealId: try #require(UUID(uuidString: MealSync.mealId)))))
                    ])
            }
        }

        @Suite("いつもの料理から作った食事を取りに行ったとき")
        struct PullingUsualDishMeal {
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
                                 "sentAt":1767225600123,"sentTimeZone":"Asia/Tokyo","entryMethod":"usual_dish","photos":[]}}
                            ],"hasMore":false,"nextAfterSequence":1,"startedOn":"2026-09-29"}
                            """
                    ),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("入口をいつもの料理を選んだとして、写真の無い食事に解くこと")
            func readsUsualDishEntry() async throws {
                let result = try await client.pullSyncChanges(
                    afterSequence: 0, clientState: .fixture())

                guard case .pulled(let page) = result else {
                    Issue.record("変更が返っていない: \(result)")
                    return
                }
                guard case .meal(let meal) = page.changes.first else {
                    Issue.record("食事が届いていない: \(page.changes)")
                    return
                }
                #expect(meal.entryMethod == .usualDish)
                #expect(meal.photoIds.isEmpty)
            }
        }
    }
}
