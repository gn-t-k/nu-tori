import Foundation
import HTTPTypes
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("送り待ちを送る")
    struct PushSyncWrites {
        @Suite("サーバーが書き込みごとの結果を返したとき")
        struct Pushed {
            let createWriteId: UUID
            let updateWriteId: UUID
            let transport: ClientTransportMock
            let client: NuToriAPIClient
            let clientState: SyncClientState
            let recordId: String
            let writes: [SyncWrite]

            init() {
                createWriteId = UUID(uuidString: "00000000-0000-4000-8000-0000000000a1")!
                updateWriteId = UUID(uuidString: "00000000-0000-4000-8000-0000000000a2")!
                clientState = .fixture()
                recordId = "00000000-0000-4000-8000-0000000000b1"
                writes = [
                    .createWeightRecord(
                        writeId: createWriteId, record: .fixture()),
                    .updateWeightRecord(
                        writeId: updateWriteId, correction: .fixture()),
                ]
                transport = .ok(
                    json: """
                        {"results":[
                          {"writeId":"\(createWriteId.canonicalString)","result":"applied"},
                          {"writeId":"\(updateWriteId.canonicalString)","result":"rejected","rejectionReason":"out_of_range"}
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

            @Test("書き込みごとの結果を、送った順に返すこと")
            func returnsResultsPerWrite() async throws {
                let result = try await client.pushSyncWrites(
                    writes, isFinalBatch: true, clientState: clientState)

                #expect(
                    result
                        == .pushed([
                            SyncWriteResult(
                                writeId: createWriteId, outcome: .applied, current: nil),
                            SyncWriteResult(
                                writeId: updateWriteId,
                                outcome: .rejected(.outOfRange), current: nil),
                        ])
                )
            }

            @Test("書き込みと端末の状態と送り切った印を、セッションのトークンつきで POST /v1/sync/writes に送ること")
            func sendsWrites() async throws {
                _ = try await client.pushSyncWrites(
                    writes, isFinalBatch: true, clientState: clientState)

                let sent = try #require(transport.requests.first)
                #expect(sent.request.method == .post)
                #expect(sent.request.path == "/v1/sync/writes")
                #expect(sent.request.headerFields[.authorization] == "Bearer session-1")
                #expect(
                    try PushSyncWritesPayload(sentBody: sent.body)
                        == PushSyncWritesPayload(
                            clientState: .init(
                                deviceId: "00000000-0000-4000-8000-0000000000d1",
                                timeZone: "Asia/Tokyo",
                                appVersion: "1.0.0",
                                osVersion: "26.0",
                                pendingWriteCount: 2,
                                oldestPendingWriteAgeSeconds: 90,
                                pendingPhotoCount: 0
                            ),
                            writes: [
                                .createWeightRecord(
                                    .init(
                                        id: "00000000-0000-4000-8000-0000000000a1",
                                        _type: .createWeightRecord,
                                        weightRecord: .init(
                                            id: recordId, weightKg: 72.4,
                                            measuredAt: 1_767_225_600_123, timeZone: "Asia/Tokyo"))
                                ),
                                .updateWeightRecord(
                                    .init(
                                        id: "00000000-0000-4000-8000-0000000000a2",
                                        _type: .updateWeightRecord,
                                        weightRecord: .init(
                                            id: recordId, weightKg: 72.4,
                                            measuredAt: 1_767_225_600_123, timeZone: "Asia/Tokyo",
                                            version: 2))
                                ),
                            ],
                            isFinalBatch: true
                        ))
            }
        }

        @Suite("アカウントの設定を直す書き込みを送るとき")
        struct AccountSettingsWrite {
            let writeId: UUID
            let settingsId: UUID
            let writes: [SyncWrite]
            let clientState: SyncClientState
            let transport: ClientTransportMock
            let client: NuToriAPIClient

            init() {
                writeId = UUID(uuidString: "00000000-0000-4000-8000-0000000000a3")!
                settingsId = UUID(uuidString: "00000000-0000-4000-8000-0000000000e1")!
                writes = [
                    .updateAccountSettings(
                        writeId: writeId,
                        settingsId: settingsId, sendsUsageData: false),
                    .updateMealFeedbackSetting(
                        writeId: writeId, settingsId: settingsId, showsMealFeedback: false),
                ]
                clientState = .fixture()
                transport = .ok(
                    json:
                        #"{"results":[{"writeId":"\#(writeId.canonicalString)","result":"applied"}]}"#
                )
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: transport,
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("記録の代わりにアカウントの設定を載せ、変えた設定だけを直す書き込みとして送ること")
            func sendsUpdateAccountSettings() async throws {
                _ = try await client.pushSyncWrites(
                    writes, isFinalBatch: true, clientState: clientState)

                let sent = try #require(transport.requests.first)
                #expect(
                    try PushSyncWritesPayload(sentBody: sent.body).writes == [
                        .updateAccountSettings(
                            .init(
                                id: "00000000-0000-4000-8000-0000000000a3",
                                _type: .updateAccountSettings,
                                accountSettings: .init(
                                    id: "00000000-0000-4000-8000-0000000000e1",
                                    sendsUsageData: false)
                            )
                        ),
                        .updateMealFeedbackSetting(
                            .init(
                                id: "00000000-0000-4000-8000-0000000000a3",
                                _type: .updateMealFeedbackSetting,
                                accountSettings: .init(
                                    id: "00000000-0000-4000-8000-0000000000e1",
                                    showsMealFeedback: false)
                            )
                        ),
                    ])
            }
        }

        @Suite("ヘルスケアから取り込んだ記録を作る書き込みを送るとき")
        struct Imported {
            let createWriteId: UUID
            let updateWriteId: UUID
            let transport: ClientTransportMock
            let client: NuToriAPIClient
            let clientState: SyncClientState
            let write: SyncWrite

            init() {
                createWriteId = UUID(uuidString: "00000000-0000-4000-8000-0000000000a1")!
                updateWriteId = UUID(uuidString: "00000000-0000-4000-8000-0000000000a2")!
                clientState = .fixture()
                write = .createWeightRecord(
                    writeId: createWriteId,
                    record: .fixture(
                        imported: .init(
                            sourceAppName: "Withings",
                            sourceBundleId: "com.withings.wiScaleNG",
                            healthKitSampleId: UUID(
                                uuidString: "00000000-0000-4000-8000-0000000000c1")!,
                            bodyFat: .init(
                                percentage: 18.5,
                                healthKitSampleId: UUID(
                                    uuidString: "00000000-0000-4000-8000-0000000000c2")!)
                        )
                    )
                )
                transport = .ok(json: #"{"results":[]}"#)
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: transport,
                    appBuildGate: .sample,
                    sessionToken: { nil }
                )
            }

            @Test("出どころと体脂肪率を添えて送ること")
            func sendsImportedSource() async throws {
                _ = try await client.pushSyncWrites(
                    [write], isFinalBatch: false, clientState: clientState)

                let sent = try #require(transport.requests.first)
                guard
                    case .createWeightRecord(let write) = try PushSyncWritesPayload(
                        sentBody: sent.body
                    ).writes.first
                else {
                    Issue.record("体重記録を作る書き込みでない")
                    return
                }
                #expect(
                    write.weightRecord.imported
                        == .init(
                            sourceAppName: "Withings",
                            sourceBundleId: "com.withings.wiScaleNG",
                            healthkitSampleUuid: "00000000-0000-4000-8000-0000000000c1",
                            bodyFat: .init(
                                percentage: 18.5,
                                healthkitSampleUuid: "00000000-0000-4000-8000-0000000000c2")
                        ))
            }
        }

        @Suite("元のサンプルが消えたという書き込みを送るとき")
        struct SourceDeleted {
            let writeIds: [UUID]
            let weightRecordId: UUID
            let transport: ClientTransportMock
            let client: NuToriAPIClient
            let clientState: SyncClientState
            let writes: [SyncWrite]

            init() {
                let writeIds = [
                    UUID(uuidString: "00000000-0000-4000-8000-0000000000a3")!,
                    UUID(uuidString: "00000000-0000-4000-8000-0000000000a4")!,
                    UUID(uuidString: "00000000-0000-4000-8000-0000000000a5")!,
                ]
                let weightRecordId = UUID(uuidString: "00000000-0000-4000-8000-0000000000b1")!
                self.writeIds = writeIds
                self.weightRecordId = weightRecordId
                clientState = .fixture()
                writes = writeIds.map {
                    .sourceDeletedWeightRecord(writeId: $0, weightRecordId: weightRecordId)
                }
                transport = .ok(
                    json: """
                        {"results":[
                          {"writeId":"\(writeIds[0].canonicalString)","result":"applied"},
                          {"writeId":"\(writeIds[1].canonicalString)","result":"ignored_tombstone"},
                          {"writeId":"\(writeIds[2].canonicalString)","result":"kept_corrected"}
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

            @Test("消えた体重記録の ID を添えて送ること")
            func sendsWeightRecordId() async throws {
                _ = try await client.pushSyncWrites(
                    [writes[0]], isFinalBatch: false, clientState: clientState)

                let sent = try #require(transport.requests.first)
                #expect(
                    try PushSyncWritesPayload(sentBody: sent.body).writes == [
                        .sourceDeletedWeightRecord(
                            .init(
                                id: "00000000-0000-4000-8000-0000000000a3",
                                _type: .sourceDeletedWeightRecord,
                                weightRecordId: "00000000-0000-4000-8000-0000000000b1"))
                    ])
            }

            @Test("消した・削除の印で捨てた・直してあるので残した結果を、送った順に返すこと")
            func returnsOutcomes() async throws {
                let result = try await client.pushSyncWrites(
                    writes, isFinalBatch: false, clientState: clientState)

                #expect(
                    result
                        == .pushed([
                            SyncWriteResult(writeId: writeIds[0], outcome: .applied, current: nil),
                            SyncWriteResult(
                                writeId: writeIds[1], outcome: .ignoredTombstone, current: nil),
                            SyncWriteResult(
                                writeId: writeIds[2], outcome: .keptCorrected, current: nil),
                        ])
                )
            }
        }

        @Suite("サーバーが知らない結果と理由を返したとき")
        struct UnknownResult {
            let createWriteId: UUID
            let updateWriteId: UUID
            let client: NuToriAPIClient
            let clientState: SyncClientState

            init() {
                createWriteId = UUID(uuidString: "00000000-0000-4000-8000-0000000000a1")!
                updateWriteId = UUID(uuidString: "00000000-0000-4000-8000-0000000000a2")!
                clientState = .fixture()
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(
                        json: """
                            {"results":[
                              {"writeId":"\(createWriteId.canonicalString)","result":"ignored_stale"},
                              {"writeId":"\(updateWriteId.canonicalString)","result":"rejected","rejectionReason":"too_old"}
                            ]}
                            """
                    ),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("落ちずに、知らない結果と理由として返すこと")
            func returnsUnknownOutcomes() async throws {
                let result = try await client.pushSyncWrites(
                    [], isFinalBatch: false, clientState: clientState)

                #expect(
                    result
                        == .pushed([
                            SyncWriteResult(
                                writeId: createWriteId,
                                outcome: .unknown(result: "ignored_stale"), current: nil),
                            SyncWriteResult(
                                writeId: updateWriteId,
                                outcome: .rejected(.unknown(reason: "too_old")), current: nil),
                        ])
                )
            }
        }

        @Suite("サーバーが受け付けなかった書き込みに今の値を添えたとき")
        struct RejectedWithCurrent {
            let ids: [UUID]
            let client: NuToriAPIClient
            let clientState: SyncClientState
            let recordId = "00000000-0000-4000-8000-0000000000b1"

            init() {
                ids = (1...5).map { UUID(uuidString: "00000000-0000-4000-8000-0000000000a\($0)")! }
                clientState = .fixture()
                let id = recordId
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(
                        json: """
                            {"results":[
                              {"writeId":"\(ids[0].canonicalString)","result":"rejected","rejectionReason":"version_too_low",
                                "current":{"status":"value","change":{"kind":"weight_record","recordId":"\(id)",
                                  "record":{"id":"\(id)","weightKg":71,"measuredAt":1767225600000,
                                    "timeZone":"Asia/Tokyo","version":1}}}},
                              {"writeId":"\(ids[1].canonicalString)","result":"rejected","rejectionReason":"version_too_low",
                                "current":{"status":"deleted","change":{"kind":"weight_record_deletion",
                                  "recordId":"\(id)","record":{}}}},
                              {"writeId":"\(ids[2].canonicalString)","result":"rejected","rejectionReason":"out_of_range",
                                "current":{"status":"absent"}},
                              {"writeId":"\(ids[3].canonicalString)","result":"rejected","rejectionReason":"out_of_range",
                                "current":{"status":"archived"}},
                              {"writeId":"\(ids[4].canonicalString)","result":"rejected","rejectionReason":"out_of_range"}
                            ]}
                            """
                    ),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("値・削除の印・無いを、取りに行く変更と同じ形で返し、知らない状態と添え忘れは nil にすること")
            func returnsCurrent() async throws {
                let result = try await client.pushSyncWrites(
                    [], isFinalBatch: false, clientState: clientState)

                guard case .pushed(let results) = result else {
                    Issue.record("結果が返っていない: \(result)")
                    return
                }
                let recordUUID = try #require(UUID(uuidString: recordId))
                let weightRecord = SyncedWeightRecord(
                    id: recordUUID, weightKilograms: 71,
                    measuredAt: Date(timeIntervalSince1970: 1_767_225_600),
                    timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")), version: 1,
                    imported: nil)
                #expect(
                    results.map(\.current) == [
                        .value(.weightRecord(weightRecord)),
                        .deleted(.weightRecordDeletion(recordId: recordUUID)),
                        .absent,
                        nil,
                        nil,
                    ])
            }
        }

        @Suite("書き込みが 500 件を超えていたときなど、サーバーが 400 を返したとき")
        struct BadRequest {
            let client: NuToriAPIClient
            let clientState: SyncClientState

            init() {
                clientState = .fixture()
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(status: .badRequest),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("要求が違うと返すこと")
            func returnsBadRequest() async throws {
                let result = try await client.pushSyncWrites(
                    [], isFinalBatch: false, clientState: clientState)
                #expect(result == .badRequest)
            }
        }

        @Suite("セッションが切れているとき")
        struct SessionExpired {
            let client: NuToriAPIClient
            let clientState: SyncClientState

            init() {
                clientState = .fixture()
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(status: .unauthorized),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("セッションが切れていると返すこと")
            func returnsSessionExpired() async throws {
                let result = try await client.pushSyncWrites(
                    [], isFinalBatch: false, clientState: clientState)
                #expect(result == .sessionExpired)
            }
        }

        @Suite("回数の歯止めにかかったとき")
        struct RateLimited {
            let client: NuToriAPIClient
            let clientState: SyncClientState

            init() {
                clientState = .fixture()
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(status: .tooManyRequests),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("回数の歯止めにかかったと返すこと")
            func returnsRateLimited() async throws {
                let result = try await client.pushSyncWrites(
                    [], isFinalBatch: false, clientState: clientState)
                #expect(result == .rateLimited)
            }
        }

        @Suite("文書に無い状態コードが返ったとき")
        struct UndocumentedStatus {
            let client: NuToriAPIClient
            let clientState: SyncClientState

            init() {
                clientState = .fixture()
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(status: .internalServerError),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("状態コードを添えて投げること")
            func throwsWithStatusCode() async {
                await #expect(throws: NuToriAPIClient.UndocumentedStatusError(statusCode: 500)) {
                    try await client.pushSyncWrites(
                        [], isFinalBatch: false, clientState: clientState)
                }
            }
        }
    }

    @Suite("変更を取りに行く")
    struct PullSyncChanges {
        @Suite("サーバーが変更を返したとき")
        struct Pulled {
            let transport: ClientTransportMock
            let client: NuToriAPIClient
            let clientState: SyncClientState
            let expectedRecord: SyncedWeightRecord

            init() {
                clientState = .fixture()
                expectedRecord = SyncedWeightRecord.fixture(
                    weightKilograms: 71.25,
                    version: 3,
                    imported: .init(
                        sourceAppName: "Withings",
                        sourceBundleId: "com.withings.wiScaleNG",
                        healthKitSampleId: UUID(
                            uuidString: "00000000-0000-4000-8000-0000000000c1")!,
                        bodyFat: .init(
                            percentage: 18.5,
                            healthKitSampleId: UUID(
                                uuidString: "00000000-0000-4000-8000-0000000000c2")!)
                    )
                )
                transport = .ok(
                    json: """
                        {"changes":[
                          {"sequence":4,"kind":"weight_record","recordId":"00000000-0000-4000-8000-0000000000b1",
                           "record":{"id":"00000000-0000-4000-8000-0000000000b1","weightKg":71.25,
                                     "measuredAt":1767225600123,"timeZone":"Asia/Tokyo","version":3,
                                     "imported":{"sourceAppName":"Withings","sourceBundleId":"com.withings.wiScaleNG",
                                                 "healthkitSampleUuid":"00000000-0000-4000-8000-0000000000c1",
                                                 "bodyFat":{"percentage":18.5,"healthkitSampleUuid":"00000000-0000-4000-8000-0000000000c2"}}}},
                          {"sequence":5,"kind":"account_settings","recordId":"00000000-0000-4000-8000-0000000000e1",
                           "record":{"id":"00000000-0000-4000-8000-0000000000e1","sendsUsageData":false}},
                          {"sequence":6,"kind":"weight_record","recordId":"y","record":{"unexpected":true}},
                          {"sequence":7,"kind":"account_settings","recordId":"z","record":{"sendsUsageData":true}},
                          {"sequence":7,"kind":"account_settings","recordId":"00000000-0000-4000-8000-0000000000e1",
                           "record":{"id":"00000000-0000-4000-8000-0000000000e1","sendsUsageData":true,"showsMealFeedback":false}},
                          {"sequence":8,"kind":"meal","recordId":"m","record":{}}
                        ],"hasMore":true,"nextAfterSequence":8,"startedOn":"2026-09-29"}
                        """
                )
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: transport,
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("記録の種類ごとに中身を解いて返し、続きと使い始めた日を添えること")
            func returnsDecodedPage() async throws {
                let result = try await client.pullSyncChanges(
                    afterSequence: 3, clientState: clientState)

                #expect(
                    result
                        == .pulled(
                            SyncChangesPage(
                                changes: [
                                    .weightRecord(expectedRecord),
                                    .accountSettings(
                                        SyncedAccountSettings(
                                            id: UUID(
                                                uuidString: "00000000-0000-4000-8000-0000000000e1")!,
                                            sendsUsageData: false, showsMealFeedback: nil,
                                            remembersFromConversation: nil,
                                            remembersHealthConditions: nil, remindsMeals: nil,
                                            remindsWeight: nil)),
                                    .unknown(kind: "weight_record"),
                                    .unknown(kind: "account_settings"),
                                    .accountSettings(
                                        SyncedAccountSettings(
                                            id: UUID(
                                                uuidString: "00000000-0000-4000-8000-0000000000e1")!,
                                            sendsUsageData: true, showsMealFeedback: false,
                                            remembersFromConversation: nil,
                                            remembersHealthConditions: nil, remindsMeals: nil,
                                            remindsWeight: nil)),
                                    .unknown(kind: "meal"),
                                ],
                                hasMore: true,
                                nextAfterSequence: 8,
                                startedOn: "2026-09-29"
                            )
                        )
                )
            }

            @Test("前回の続きと端末の状態を、セッションのトークンつきで GET /v1/sync/changes に送ること")
            func sendsQuery() async throws {
                _ = try await client.pullSyncChanges(afterSequence: 3, clientState: clientState)

                let sent = try #require(transport.requests.first)
                let path = try #require(sent.request.path)
                let components = try #require(URLComponents(string: "https://api.example\(path)"))
                let query = Dictionary(
                    uniqueKeysWithValues: (components.queryItems ?? []).map {
                        ($0.name, $0.value ?? "")
                    })
                #expect(sent.request.method == .get)
                #expect(components.path == "/v1/sync/changes")
                #expect(sent.request.headerFields[.authorization] == "Bearer session-1")
                #expect(
                    query == [
                        "deviceId": "00000000-0000-4000-8000-0000000000d1",
                        "timeZone": "Asia/Tokyo",
                        "appVersion": "1.0.0",
                        "osVersion": "26.0",
                        "pendingWriteCount": "2",
                        "oldestPendingWriteAgeSeconds": "90",
                        "pendingPhotoCount": "0",
                        "afterSequence": "3",
                    ])
            }
        }

        @Suite("サーバーが削除の印を返したとき")
        struct Deletion {
            let client: NuToriAPIClient
            let clientState: SyncClientState

            init() {
                clientState = .fixture()
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(
                        json: """
                            {"changes":[
                              {"sequence":7,"kind":"weight_record_deletion","recordId":"00000000-0000-4000-8000-0000000000b1","record":{}},
                              {"sequence":8,"kind":"weight_record_deletion","recordId":"not-a-uuid","record":{}}
                            ],"hasMore":false,"nextAfterSequence":8,"startedOn":"2026-09-29"}
                            """
                    ),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("削除の印を、消えた記録の ID つきで返し、ID が読めないものは読み飛ばせる形で返すこと")
            func returnsDeletions() async throws {
                let result = try await client.pullSyncChanges(
                    afterSequence: 6, clientState: clientState)

                #expect(
                    result
                        == .pulled(
                            SyncChangesPage(
                                changes: [
                                    .weightRecordDeletion(
                                        recordId: UUID(
                                            uuidString: "00000000-0000-4000-8000-0000000000b1")!),
                                    .unknown(kind: "weight_record_deletion"),
                                ],
                                hasMore: false,
                                nextAfterSequence: 8,
                                startedOn: "2026-09-29"
                            )
                        )
                )
            }
        }

        @Suite("使い始めた日がまだ決まっていないとき")
        struct WithoutStartedOn {
            let client: NuToriAPIClient
            let clientState: SyncClientState

            init() {
                clientState = .fixture()
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(
                        json:
                            #"{"changes":[],"hasMore":false,"nextAfterSequence":0,"startedOn":null}"#
                    ),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("使い始めた日を nil にして返すこと")
            func returnsNilStartedOn() async throws {
                let result = try await client.pullSyncChanges(
                    afterSequence: 0, clientState: clientState)

                #expect(
                    result
                        == .pulled(
                            SyncChangesPage(
                                changes: [], hasMore: false, nextAfterSequence: 0, startedOn: nil)
                        ))
            }
        }

        @Suite("セッションが切れているとき")
        struct SessionExpired {
            let client: NuToriAPIClient
            let clientState: SyncClientState

            init() {
                clientState = .fixture()
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(status: .unauthorized),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("セッションが切れていると返すこと")
            func returnsSessionExpired() async throws {
                let result = try await client.pullSyncChanges(
                    afterSequence: 0, clientState: clientState)
                #expect(result == .sessionExpired)
            }
        }

        @Suite("回数の歯止めにかかったとき")
        struct RateLimited {
            let client: NuToriAPIClient
            let clientState: SyncClientState

            init() {
                clientState = .fixture()
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(status: .tooManyRequests),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("回数の歯止めにかかったと返すこと")
            func returnsRateLimited() async throws {
                let result = try await client.pullSyncChanges(
                    afterSequence: 0, clientState: clientState)
                #expect(result == .rateLimited)
            }
        }
    }
}
