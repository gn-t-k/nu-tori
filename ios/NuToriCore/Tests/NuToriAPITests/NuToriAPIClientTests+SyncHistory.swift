import Foundation
import HTTPTypes
import NuToriAPI
import NuToriTestSupport
import Testing

extension NuToriAPIClientTests {
    @Suite("選んだ種類の記録を、新しい順に取りに行く")
    struct SyncHistory {
        static func client(_ transport: ClientTransportMock) -> NuToriAPIClient {
            NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!, transport: transport,
                appBuildGate: .sample, sessionToken: { "session-1" })
        }

        @Test("種類と続きの位置を送り、変更と次の位置を返すこと")
        func pulls() async throws {
            let recordId = UUID()
            let transport = ClientTransportMock.sync(historyPages: [
                """
                {"changes":[{"sequence":7,"kind":"weight_record_deletion",
                  "recordId":"\(recordId.canonicalString)","record":{}}],"nextBeforeSequence":7,
                  "newestSequence":42,"completeFrom":"2026-09-20","startedOn":"2026-09-01"}
                """
            ])

            let result = try await Self.client(transport).pullSyncHistory(
                kinds: ["meal", "weight_record"], beforeSequence: 30,
                timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")))

            #expect(
                transport.historyQueries
                    == [.init(kinds: ["meal", "weight_record"], beforeSequence: "30")])
            #expect(
                result
                    == .pulled(
                        SyncHistoryPage(
                            changes: [.weightRecordDeletion(recordId: recordId)],
                            nextBeforeSequence: 7, newestSequence: 42,
                            completeFrom: "2026-09-20", startedOn: "2026-09-01")))
        }

        @Test("セッションが切れていれば、そう返すこと")
        func reportsExpiredSession() async throws {
            let result = try await Self.client(.sync(historyStatuses: [.unauthorized]))
                .pullSyncHistory(kinds: ["meal"], beforeSequence: nil, timeZone: .gmt)

            #expect(result == .sessionExpired)
        }
    }
}
