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

        static func pulledChanges(_ change: String) async throws -> [SyncChange] {
            let client = NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!,
                transport: ClientTransportMock.ok(
                    json: """
                        {"changes":[\(change)],"hasMore":false,"nextAfterSequence":1,"startedOn":"2026-09-29"}
                        """
                ),
                appBuildGate: .sample,
                sessionToken: { "session-1" }
            )
            let result = try await client.pullSyncChanges(
                afterSequence: 0, clientState: .fixture())
            guard case .pulled(let page) = result else {
                Issue.record("変更を取りに行けていない: \(result)")
                return []
            }
            return page.changes
        }

        @Suite("並びが届いたとき")
        struct ListArrived {
            let changes: [SyncChange]

            init() async throws {
                changes = try await UsualDishesSync.pulledChanges(
                    """
                    {"sequence":1,"kind":"usual_dishes","recordId":"\(UsualDishesSync.recordId)",
                     "record":{"dishIds":["\(UsualDishesSync.secondDishId)","\(UsualDishesSync.firstDishId)"]}}
                    """)
            }

            @Test("並びの順のまま解くこと")
            func decodesInOrder() throws {
                let first = try #require(UUID(uuidString: UsualDishesSync.firstDishId))
                let second = try #require(UUID(uuidString: UsualDishesSync.secondDishId))
                #expect(changes == [.usualDishes(SyncedUsualDishes(dishIds: [second, first]))])
            }
        }

        @Suite("読めない ID を含む並びが届いたとき")
        struct ListWithUnreadableIdArrived {
            let changes: [SyncChange]

            init() async throws {
                changes = try await UsualDishesSync.pulledChanges(
                    """
                    {"sequence":1,"kind":"usual_dishes","recordId":"\(UsualDishesSync.recordId)",
                     "record":{"dishIds":["\(UsualDishesSync.firstDishId)","not-a-uuid"]}}
                    """)
            }

            @Test("並びごと読み飛ばせる形にすること")
            func skipsWholeList() {
                #expect(changes == [.unknown(kind: "usual_dishes")])
            }
        }

        @Suite("候補が無くなった印が届いたとき")
        struct AbsenceArrived {
            let changes: [SyncChange]

            init() async throws {
                changes = try await UsualDishesSync.pulledChanges(
                    """
                    {"sequence":1,"kind":"usual_dishes_absence","recordId":"\(UsualDishesSync.recordId)","record":{}}
                    """)
            }

            @Test("無くなった印に解くこと")
            func decodesAbsence() {
                #expect(changes == [.usualDishesAbsence])
            }
        }
    }
}
