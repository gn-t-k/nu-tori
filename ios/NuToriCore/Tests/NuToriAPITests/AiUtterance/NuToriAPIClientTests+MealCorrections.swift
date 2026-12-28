import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("返事に付く、当てた食事の直し")
    struct MealCorrections {
        static let mealId = UUID(uuidString: "00000000-0000-4000-8000-0000000000f1")!
        static let dishId = UUID(uuidString: "00000000-0000-4000-8000-0000000000d1")!
        static let ingredientId = UUID(uuidString: "00000000-0000-4000-8000-0000000000e1")!
        static let place = """
            "mealId":"\(mealId.canonicalString)","dishId":"\(dishId.canonicalString)"
            """

        static func pulledReply(_ correctionFields: String) async throws -> SyncedAiUtterance {
            let replyId = "00000000-0000-4000-8000-0000000000a1"
            let client = NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!,
                transport: ClientTransportMock.ok(
                    json: """
                        {"changes":[
                          {"sequence":1,"kind":"ai_utterance","recordId":"\(replyId)",
                           "record":{"id":"\(replyId)","body":"半分に直しました。",
                             "sentTextId":"00000000-0000-4000-8000-0000000000b1",
                             "mealIds":[]\(correctionFields)}}
                        ],"hasMore":false,"nextAfterSequence":1,"startedOn":"2026-09-29"}
                        """),
                appBuildGate: .sample,
                sessionToken: { "session-1" })
            guard
                case .pulled(let page) = try await client.pullSyncChanges(
                    afterSequence: 0, clientState: .fixture()),
                case .aiUtterance(let reply) = try #require(page.changes.first)
            else {
                throw UnexpectedChange()
            }
            return reply
        }

        struct UnexpectedChange: Error {}

        static func correction(_ name: String, _ change: MealCorrection.Change) -> MealCorrection {
            MealCorrection(mealId: mealId, dishId: dishId, name: name, change: change)
        }

        @Test("5つの直しを、届いた順に読むこと")
        func readsEveryType() async throws {
            let reply = try await Self.pulledReply(
                """
                ,"mealCorrections":[
                  {"type":"dish_quantity",\(Self.place),
                   "name":"カレーライス","unit":"人前","fromQuantity":1,"toQuantity":0.5},
                  {"type":"dish_name",\(Self.place),"name":"納豆ごはん","toName":"卵かけごはん"},
                  {"type":"dish_deletion",\(Self.place),"name":"味噌汁"},
                  {"type":"ingredient_quantity",\(Self.place),
                   "ingredientId":"\(Self.ingredientId.canonicalString)","dishName":"親子丼",
                   "name":"ご飯","unit":"g","fromQuantity":200,"toQuantity":250},
                  {"type":"ingredient_deletion",\(Self.place),
                   "ingredientId":"\(Self.ingredientId.canonicalString)","dishName":"サラダ",
                   "name":"ドレッシング"}
                ]
                """)

            #expect(
                reply.mealCorrections == [
                    Self.correction(
                        "カレーライス", .dishQuantity(.init(unit: "人前", from: 1, to: 0.5))),
                    Self.correction("納豆ごはん", .dishName(to: "卵かけごはん")),
                    Self.correction("味噌汁", .dishDeletion),
                    Self.correction(
                        "ご飯",
                        .ingredientQuantity(
                            .init(ingredientId: Self.ingredientId, dishName: "親子丼"),
                            .init(unit: "g", from: 200, to: 250))),
                    Self.correction(
                        "ドレッシング",
                        .ingredientDeletion(
                            .init(ingredientId: Self.ingredientId, dishName: "サラダ"))),
                ])
        }

        private func undo(serverName: String) async throws -> MealCorrectionsUndo {
            try await Self.pulledReply(
                #","mealCorrections":[],"mealCorrectionsUndo":"\#(serverName)""#
            ).mealCorrectionsUndo
        }

        @Test("元に戻せるか、戻せないか、もう戻したかを読むこと")
        func readsUndo() async throws {
            #expect(try await undo(serverName: "available") == .available)
            #expect(try await undo(serverName: "unavailable") == .unavailable)
            #expect(try await undo(serverName: "undone") == .undone)
        }

        @Test("元に戻せるかの知らない値は、戻せないとすること")
        func readsUnknownUndo() async throws {
            #expect(try await undo(serverName: "expired") == .unavailable)
        }

        @Test("知らない種類と、欄が足りないか型の違うものだけを読み飛ばし、本文と残りの直しを読むこと")
        func skipsUnreadableElements() async throws {
            let reply = try await Self.pulledReply(
                """
                ,"mealCorrections":[
                  {"type":"meal_time",\(Self.place),"name":"昼"},
                  {"type":"dish_quantity",\(Self.place),
                   "name":"カレーライス","unit":"人前","fromQuantity":1},
                  {"type":"dish_quantity",\(Self.place),
                   "name":"カレーライス","unit":"人前","fromQuantity":"1","toQuantity":0.5},
                  {"type":"dish_name",\(Self.place),"name":"納豆ごはん"},
                  {"type":"dish_deletion","dishId":"\(Self.dishId.canonicalString)","name":"味噌汁"},
                  {"type":"ingredient_deletion",\(Self.place),
                   "ingredientId":"not-a-uuid","dishName":"サラダ","name":"レタス"},
                  {"type":"dish_deletion",\(Self.place),"name":"漬物"}
                ]
                """)

            #expect(reply.body == "半分に直しました。")
            #expect(reply.mealCorrections == [Self.correction("漬物", .dishDeletion)])
        }

        @Test("送る文章に、当てた直しを見せて元に戻せるアプリである印を付けること")
        func marksSentText() async throws {
            let transport = ClientTransportMock.sync()
            let client = NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!, transport: transport,
                appBuildGate: .sample, sessionToken: { "session-1" })

            _ = try await client.pushSyncWrites(
                [
                    .createSentText(
                        writeId: UUID(),
                        sentText: SyncedSentText(
                            id: UUID(), body: "半分残した",
                            sentAt: Date(timeIntervalSince1970: 1_767_229_200), timeZone: .gmt))
                ], isFinalBatch: true, clientState: .fixture())

            let payload = try PushSyncWritesPayload(sentBody: transport.requests.first?.body)
            guard case .createSentText(let write) = try #require(payload.writes.first) else {
                throw UnexpectedChange()
            }
            #expect(write.showsMealCorrections == true)
        }

        @Test("古いサーバーの、直しの欄が無い返事は、直しが無く、元に戻せない返事として読むこと")
        func readsReplyWithoutCorrections() async throws {
            let reply = try await Self.pulledReply("")

            #expect(reply.body == "半分に直しました。")
            #expect(reply.mealCorrections.isEmpty)
            #expect(reply.mealCorrectionsUndo == .unavailable)
        }
    }
}
