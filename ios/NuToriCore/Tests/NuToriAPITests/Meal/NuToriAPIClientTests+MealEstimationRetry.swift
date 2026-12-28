import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("食事の推定のやり直し")
    struct MealEstimationRetry {
        static let mealId = "00000000-0000-4000-8000-0000000000b1"

        @Suite("やり直す書き込みを送り、押しすぎで断られたとき")
        struct Rejected {
            let writeId: UUID
            let transport: ClientTransportMock
            let client: NuToriAPIClient

            init() {
                let writeId = UUID()
                self.writeId = writeId
                transport = .ok(
                    json: """
                        {"results":[{"writeId":"\(writeId.canonicalString)","result":"rejected",
                          "rejectionReason":"retried_too_often","current":{"status":"absent"}}]}
                        """)
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!, transport: transport,
                    appBuildGate: .sample, sessionToken: { "session-1" })
            }

            @Test("食事の ID を載せて送り、断られた理由を読むこと")
            func sendsAndReadsReason() async throws {
                let result = try await client.pushSyncWrites(
                    [
                        .retryMealEstimation(
                            writeId: writeId,
                            mealId: try #require(UUID(uuidString: MealEstimationRetry.mealId)))
                    ], isFinalBatch: true, clientState: .fixture())

                let sent = try #require(transport.requests.first)
                #expect(
                    try PushSyncWritesPayload(sentBody: sent.body).writes == [
                        .retryMealEstimation(
                            .init(
                                id: writeId.canonicalString, _type: .retryMealEstimation,
                                mealId: MealEstimationRetry.mealId))
                    ])
                #expect(
                    result
                        == .pushed([
                            SyncWriteResult(
                                writeId: writeId, outcome: .rejected(.retriedTooOften),
                                current: .absent)
                        ]))
            }
        }

        @Suite("推定の状態を取りに行ったとき")
        struct Pulling {
            static func statuses(_ records: [String]) async throws
                -> [SyncedMealEstimationStatus.Status]
            {
                let mealId = MealEstimationRetry.mealId
                let changes = records.enumerated().map { index, fields in
                    """
                    {"sequence":\(index + 1),"kind":"meal_estimation_status","recordId":"\(mealId)",
                     "record":{"mealId":"\(mealId)",\(fields)}}
                    """
                }
                let client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(
                        json: """
                            {"changes":[\(changes.joined(separator: ","))],"hasMore":false,
                             "nextAfterSequence":\(records.count),"startedOn":null}
                            """),
                    appBuildGate: .sample, sessionToken: { "session-1" })
                guard
                    case .pulled(let page) = try await client.pullSyncChanges(
                        afterSequence: 0, clientState: .fixture())
                else { return [] }
                return page.changes.compactMap {
                    if case .mealEstimationStatus(let status) = $0 { status.status } else { nil }
                }
            }

            @Test("推定中のやり直しは推定し直し中、失敗のやり直せるは、やり直せる失敗と読むこと")
            func readsRetry() async throws {
                let statuses = try await Self.statuses([
                    #""status":"estimating","retry":"retrying""#,
                    #""status":"failed","retry":"available""#,
                    #""status":"failed","retry":"available","retryableAt":1790000000000"#,
                ])

                #expect(
                    statuses == [
                        .retrying, .failedRetryable(notBefore: nil),
                        .failedRetryable(notBefore: Date(timeIntervalSince1970: 1_790_000_000)),
                    ])
            }

            @Test("やり直しの値が無いか知らなければ、やり直しの無い状態と読むこと")
            func ignoresMissingAndUnknownRetry() async throws {
                let statuses = try await Self.statuses([
                    #""status":"estimating""#, #""status":"estimating","retry":"paused""#,
                    #""status":"failed""#, #""status":"failed","retry":"paused""#,
                ])

                #expect(statuses == [.estimating, .estimating, .failed, .failed])
            }
        }
    }
}
