import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("材料を足す・入れ替える・消す書き込みと、足した材料の同期")
    struct IngredientEditSync {
        static let writeId = "00000000-0000-4000-8000-0000000000a1"
        static let dishId = "00000000-0000-4000-8000-0000000000d1"
        static let ingredientId = "00000000-0000-4000-8000-0000000000e1"
        static let replacedId = "00000000-0000-4000-8000-0000000000e2"

        static func client(_ transport: ClientTransportMock) throws -> NuToriAPIClient {
            NuToriAPIClient(
                serverURL: try #require(URL(string: "https://api.example")), transport: transport,
                appBuildGate: .sample, sessionToken: { "session-1" })
        }

        static func uuid(_ string: String) throws -> UUID {
            try #require(UUID(uuidString: string))
        }

        static func sentWrite(_ write: SyncWrite) async throws -> [String: Any] {
            let transport = ClientTransportMock.ok(json: #"{"results":[]}"#)
            _ = try await client(transport).pushSyncWrites(
                [write], isFinalBatch: true, clientState: .fixture())
            let body = try #require(transport.requests.first?.body)
            let json = try #require(
                try JSONSerialization.jsonObject(with: Data(body.utf8)) as? [String: Any])
            return try #require((json["writes"] as? [[String: Any]])?.first)
        }

        @Suite("書き込みを送るとき")
        struct Pushing {
            @Test("入れ替える材料の書き込みに、量に入っている値と、入れ替える材料の ID を載せること")
            func sendsEnteredIngredient() async throws {
                let write = try await sentWrite(
                    .enterIngredient(
                        writeId: try uuid(writeId),
                        ingredient: NewIngredient(
                            id: try uuid(ingredientId), dishId: try uuid(dishId), name: "親子丼",
                            quantity: 1, unit: "杯", nutrients: ["energy_kcal": 720.5],
                            positionInDish: 0, replacedIngredientIds: [try uuid(replacedId)])))

                #expect(write["type"] as? String == "enter_ingredient")
                #expect(write["ingredientId"] as? String == ingredientId)
                #expect(write["dishId"] as? String == dishId)
                #expect(write["nutrients"] as? [String: Double] == ["energy_kcal": 720.5])
                #expect(write["replacedIngredientIds"] as? [String] == [replacedId])
            }

            @Test("足すだけの材料の書き込みに、入れ替える材料を空の配列で載せること")
            func sendsEmptyReplacement() async throws {
                let write = try await sentWrite(
                    .enterIngredient(
                        writeId: try uuid(writeId),
                        ingredient: NewIngredient(
                            id: try uuid(ingredientId), dishId: try uuid(dishId), name: "ゆで卵",
                            quantity: 1, unit: "個", nutrients: ["energy_kcal": 76],
                            positionInDish: 2, replacedIngredientIds: [])))

                #expect((write["replacedIngredientIds"] as? [String])?.isEmpty == true)
            }

            @Test("量を書かずに推定で足す書き込みから、量のキーを省くこと")
            func omitsAmountKey() async throws {
                let withAmount = try await sentWrite(
                    .estimateDishIngredient(
                        writeId: try uuid(writeId), dishId: try uuid(dishId), name: "ゆで卵",
                        amount: "1個"))
                let withoutAmount = try await sentWrite(
                    .estimateDishIngredient(
                        writeId: try uuid(writeId), dishId: try uuid(dishId), name: "ゆで卵",
                        amount: nil))

                #expect(withAmount["amount"] as? String == "1個")
                #expect(!withoutAmount.keys.contains("amount"))
            }
        }

        @Suite("最後の材料を消す書き込みを、受け付けなかったとき")
        struct LastIngredientRejected {
            @Test("理由を最後の材料と読むこと")
            func readsReason() async throws {
                let client = try client(
                    .ok(
                        json: """
                            {"results":[{"writeId":"\(writeId)","result":"rejected",
                              "rejectionReason":"last_ingredient"}]}
                            """))

                let result = try await client.pushSyncWrites(
                    [
                        .deleteIngredient(
                            writeId: try uuid(writeId), ingredientId: try uuid(ingredientId))
                    ], isFinalBatch: true, clientState: .fixture())

                #expect(
                    result
                        == .pushed([
                            SyncWriteResult(
                                writeId: try uuid(writeId), outcome: .rejected(.lastIngredient),
                                current: nil)
                        ]))
            }
        }

        @Suite("材料と料理ごとの推定の状態を取りに行ったとき")
        struct Pulling {
            static func changes(_ json: String) async throws -> [SyncChange] {
                let client = try client(
                    .ok(
                        json: """
                            {"changes":[\(json)],"hasMore":false,"nextAfterSequence":1,
                             "startedOn":"2026-09-29"}
                            """))
                guard
                    case .pulled(let page) = try await client.pullSyncChanges(
                        afterSequence: 0, clientState: .fixture())
                else { return [] }
                return page.changes
            }

            static func ingredient(flags: String) async throws -> SyncedIngredient? {
                guard
                    case .ingredient(let ingredient)? = try await changes(
                        """
                        {"sequence":1,"kind":"ingredient","recordId":"\(ingredientId)",
                         "record":{"id":"\(ingredientId)","dishId":"\(dishId)","name":"ゆで卵",
                           "quantity":1,"quantitySource":"corrected","unit":"個",
                           "edibleGramsPerUnit":1,"positionInDish":2,
                           "nutrientSource":{"type":"nutrition_label","labelBasisGrams":1},
                           "nutrients":{"energy_kcal":76}\(flags)}}
                        """
                    ).first
                else { return nil }
                return ingredient
            }

            @Test("使う人が足した印と、栄養を自分で入れた印を読むこと")
            func readsFlags() async throws {
                let ingredient = try #require(
                    try await Self.ingredient(
                        flags: #","addedByUser":true,"nutrientsEntered":true"#))

                #expect(ingredient.addedByUser)
                #expect(ingredient.nutrientSource == .entered(basisGrams: 1))
            }

            @Test("お店の公表値の材料を、店の名前と表の URL と確かめた時刻と一緒に読むこと")
            func readsShopPublication() async throws {
                let ingredient = try #require(
                    try await Self.ingredient(
                        flags: """
                            ,"publishedBy":{"shop":"見本の牛丼店","item":"牛丼 並盛",
                              "url":"https://example.com/nutrition","checkedAt":1797692400000,
                              "valuesChangedAt":1797606000000}
                            """))

                #expect(
                    ingredient.nutrientSource
                        == .shopPublished(
                            basisGrams: 1,
                            publication: .init(
                                shop: "見本の牛丼店",
                                tableURL: try #require(
                                    URL(string: "https://example.com/nutrition")),
                                checkedAt: Date(timeIntervalSince1970: 1_797_692_400))))
            }

            @Test("印の欄が無い古い応答では、使う人が足していない、栄養成分表示の材料と読むこと")
            func readsWithoutFlags() async throws {
                let ingredient = try #require(try await Self.ingredient(flags: ""))

                #expect(!ingredient.addedByUser)
                #expect(ingredient.nutrientSource == .nutritionLabel(basisGrams: 1))
            }

            @Test("足している材料の名前を推定の状態と一緒に読み、欄が無い応答では持たないこと")
            func readsIngredientAddition() async throws {
                let changes = try await Self.changes(
                    """
                    {"sequence":1,"kind":"dish_estimation_status","recordId":"\(dishId)",
                     "record":{"dishId":"\(dishId)","status":"estimated",
                       "ingredientAddition":{"name":"ゆで卵","failed":true}}},
                    {"sequence":2,"kind":"dish_estimation_status","recordId":"\(dishId)",
                     "record":{"dishId":"\(dishId)","status":"estimated"}}
                    """)

                #expect(
                    changes == [
                        .dishEstimationStatus(
                            .init(
                                dishId: try uuid(dishId), status: .estimated,
                                ingredientAddition: .init(name: "ゆで卵", failed: true))),
                        .dishEstimationStatus(
                            .init(
                                dishId: try uuid(dishId), status: .estimated,
                                ingredientAddition: nil)),
                    ])
            }
        }
    }
}
