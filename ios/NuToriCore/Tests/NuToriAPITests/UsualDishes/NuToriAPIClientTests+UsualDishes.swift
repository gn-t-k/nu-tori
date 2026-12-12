import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("いつもの料理の変更を取りに行ったとき")
    struct UsualDishesSync {
        static let firstDishId = "00000000-0000-4000-8000-0000000000c1"
        static let secondDishId = "00000000-0000-4000-8000-0000000000c2"
        static let recordId = "00000000-0000-0000-0000-000000000000"

        let client: NuToriAPIClient

        init() {
            client = NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!,
                transport: ClientTransportMock.ok(
                    json: """
                        {"changes":[
                          {"sequence":1,"kind":"usual_dishes","recordId":"\(Self.recordId)",
                           "record":{"dishIds":["\(Self.secondDishId)","\(Self.firstDishId)"]}},
                          {"sequence":2,"kind":"usual_dishes","recordId":"\(Self.recordId)",
                           "record":{"dishIds":["\(Self.firstDishId)","not-a-uuid"]}},
                          {"sequence":3,"kind":"usual_dishes_absence","recordId":"\(Self.recordId)","record":{}}
                        ],"hasMore":false,"nextAfterSequence":3,"startedOn":"2026-09-29"}
                        """
                ),
                appBuildGate: .sample,
                sessionToken: { "session-1" }
            )
        }

        @Test("並びの順のまま解き、読めない ID を含む並びは読み飛ばせる形にし、候補が無くなった印を解くこと")
        func returnsChanges() async throws {
            let result = try await client.pullSyncChanges(
                afterSequence: 0, clientState: .fixture())

            let first = try #require(UUID(uuidString: Self.firstDishId))
            let second = try #require(UUID(uuidString: Self.secondDishId))
            #expect(
                result
                    == .pulled(
                        SyncChangesPage(
                            changes: [
                                .usualDishes(SyncedUsualDishes(dishIds: [second, first])),
                                .unknown(kind: "usual_dishes"),
                                .usualDishesAbsence,
                            ],
                            hasMore: false,
                            nextAfterSequence: 3,
                            startedOn: "2026-09-29"
                        )))
        }
    }
}
