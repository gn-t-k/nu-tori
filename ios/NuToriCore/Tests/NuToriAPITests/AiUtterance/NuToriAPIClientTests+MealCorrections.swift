import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("返事に付く食事の直し方")
    struct MealCorrections {
        static let dishId = UUID(uuidString: "00000000-0000-4000-8000-0000000000d1")!
        static let ingredientId = UUID(uuidString: "00000000-0000-4000-8000-0000000000e1")!

        static func pulledReply(mealCorrections: String) async throws -> SyncedAiUtterance {
            let replyId = "00000000-0000-4000-8000-0000000000a1"
            let client = NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!,
                transport: ClientTransportMock.ok(
                    json: """
                        {"changes":[
                          {"sequence":1,"kind":"ai_utterance","recordId":"\(replyId)",
                           "record":{"id":"\(replyId)","body":"半分に直しますね。",
                             "sentTextId":"00000000-0000-4000-8000-0000000000b1",
                             "mealIds":[]\(mealCorrections)}}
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

        @Test("5つの直し方を、届いた順に読むこと")
        func readsEveryType() async throws {
            let reply = try await Self.pulledReply(
                mealCorrections: """
                    ,"mealCorrections":[
                      {"type":"dish_quantity","dishId":"\(Self.dishId.canonicalString)",
                       "name":"カレーライス","unit":"人前","fromQuantity":1,"toQuantity":0.5},
                      {"type":"dish_name","dishId":"\(Self.dishId.canonicalString)",
                       "name":"納豆ごはん","toName":"卵かけごはん"},
                      {"type":"dish_deletion","dishId":"\(Self.dishId.canonicalString)","name":"味噌汁"},
                      {"type":"ingredient_quantity","ingredientId":"\(Self.ingredientId.canonicalString)",
                       "name":"ご飯","unit":"g","fromQuantity":200,"toQuantity":250},
                      {"type":"ingredient_deletion",
                       "ingredientId":"\(Self.ingredientId.canonicalString)","name":"ドレッシング"}
                    ]
                    """)

            #expect(
                reply.mealCorrections == [
                    .dishQuantity(
                        dishId: Self.dishId, name: "カレーライス",
                        change: .init(unit: "人前", from: 1, to: 0.5)),
                    .dishName(dishId: Self.dishId, name: "納豆ごはん", toName: "卵かけごはん"),
                    .dishDeletion(dishId: Self.dishId, name: "味噌汁"),
                    .ingredientQuantity(
                        ingredientId: Self.ingredientId, name: "ご飯",
                        change: .init(unit: "g", from: 200, to: 250)),
                    .ingredientDeletion(ingredientId: Self.ingredientId, name: "ドレッシング"),
                ])
        }

        @Test("知らない種類と、欄が足りないか型の違うものだけを読み飛ばし、本文と残りの直し方を読むこと")
        func skipsUnreadableElements() async throws {
            let reply = try await Self.pulledReply(
                mealCorrections: """
                    ,"mealCorrections":[
                      {"type":"meal_time","mealId":"00000000-0000-4000-8000-0000000000f1","name":"昼"},
                      {"type":"dish_quantity","dishId":"\(Self.dishId.canonicalString)",
                       "name":"カレーライス","unit":"人前","fromQuantity":1},
                      {"type":"dish_quantity","dishId":"\(Self.dishId.canonicalString)",
                       "name":"カレーライス","unit":"人前","fromQuantity":"1","toQuantity":0.5},
                      {"type":"dish_deletion","dishId":"not-a-uuid","name":"味噌汁"},
                      {"type":"ingredient_deletion",
                       "ingredientId":"\(Self.ingredientId.canonicalString)","name":"ドレッシング"}
                    ]
                    """)

            #expect(reply.body == "半分に直しますね。")
            #expect(
                reply.mealCorrections == [
                    .ingredientDeletion(ingredientId: Self.ingredientId, name: "ドレッシング")
                ])
        }

        @Test("直し方の欄が無い返事は、直し方の無い返事として読むこと")
        func readsReplyWithoutCorrections() async throws {
            let reply = try await Self.pulledReply(mealCorrections: "")

            #expect(reply.body == "半分に直しますね。")
            #expect(reply.mealCorrections.isEmpty)
        }
    }
}
