import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("いつもの食事の時刻の変更を取りに行ったとき")
    struct UsualMealTimesSync {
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

        @Test("時刻が届いたら、時間帯ごとに解くこと")
        func decodesTimes() async throws {
            let changes = try await UsualMealTimesSync.pulledChanges(
                """
                {"sequence":1,"kind":"usual_meal_times","recordId":"\(UsualMealTimesSync.recordId)",
                 "record":{"times":[{"slot":"lunch","minuteOfDay":720,"slotStartMinuteOfDay":630,"slotEndMinuteOfDay":900}]}}
                """)

            #expect(
                changes == [
                    .usualMealTimes(
                        SyncedUsualMealTimes(times: [
                            .init(
                                slot: .lunch, minuteOfDay: 720, slotStartMinuteOfDay: 630,
                                slotEndMinuteOfDay: 900)
                        ]))
                ])
        }

        @Test("知らない時間帯を含むときは、まとめて読み飛ばせる形にすること")
        func skipsUnknownSlot() async throws {
            let changes = try await UsualMealTimesSync.pulledChanges(
                """
                {"sequence":1,"kind":"usual_meal_times","recordId":"\(UsualMealTimesSync.recordId)",
                 "record":{"times":[{"slot":"brunch","minuteOfDay":720,"slotStartMinuteOfDay":630,"slotEndMinuteOfDay":900}]}}
                """)

            #expect(changes == [.unknown(kind: "usual_meal_times")])
        }

        @Test("学べた時間帯が無くなった印を解くこと")
        func decodesAbsence() async throws {
            let changes = try await UsualMealTimesSync.pulledChanges(
                """
                {"sequence":1,"kind":"usual_meal_times_absence","recordId":"\(UsualMealTimesSync.recordId)","record":{}}
                """)

            #expect(changes == [.usualMealTimesAbsence])
        }
    }
}
