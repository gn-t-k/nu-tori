import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("覚えていることの同期")
    struct PersonalNoteSync {
        static let noteId = "00000000-0000-4000-8000-0000000000a1"
        static let sentTextId = "00000000-0000-4000-8000-0000000000b1"

        static func changeId(_ number: Int) -> String {
            "00000000-0000-4000-8000-0000000000c\(number)"
        }

        @Suite("覚えていることと、読み取りの変更を取りに行ったとき")
        struct PullingChanges {
            let client: NuToriAPIClient

            init() {
                client = NuToriAPIClient(
                    serverURL: URL(string: "https://api.example")!,
                    transport: ClientTransportMock.ok(
                        json: """
                            {"changes":[
                              {"sequence":1,"kind":"personal_note","recordId":"\(PersonalNoteSync.noteId)",
                               "record":{"id":"\(PersonalNoteSync.noteId)","body":"魚は苦手",
                                 "addedAt":1792368000123}},
                              {"sequence":2,"kind":"personal_note_deletion",
                               "recordId":"\(PersonalNoteSync.noteId)","record":{}},
                              {"sequence":3,"kind":"personal_note_reading",
                               "recordId":"\(PersonalNoteSync.sentTextId)",
                               "record":{"changes":[
                                 {"id":"\(PersonalNoteSync.changeId(1))","type":"added",
                                  "personalNoteId":"\(PersonalNoteSync.noteId)"},
                                 {"id":"\(PersonalNoteSync.changeId(2))","type":"replaced",
                                  "personalNoteId":"\(PersonalNoteSync.noteId)","body":"肉は苦手"},
                                 {"id":"\(PersonalNoteSync.changeId(3))","type":"removed",
                                  "personalNoteId":"\(PersonalNoteSync.noteId)"},
                                 {"id":"\(PersonalNoteSync.changeId(4))","type":"asked",
                                  "personalNoteId":"\(PersonalNoteSync.noteId)","body":"痛風がある"},
                                 {"id":"\(PersonalNoteSync.changeId(5))","type":"declined"},
                                 {"id":"\(PersonalNoteSync.changeId(6))","type":"undone"},
                                 {"id":"\(PersonalNoteSync.changeId(7))","type":"type_added_later"}
                               ]}}
                            ],"hasMore":false,"nextAfterSequence":3,"startedOn":"2026-09-29"}
                            """
                    ),
                    appBuildGate: .sample,
                    sessionToken: { "session-1" }
                )
            }

            @Test("覚えていることと削除と読み取りを解き、知らない変え方だけを読み飛ばすこと")
            func returnsChanges() async throws {
                let result = try await client.pullSyncChanges(
                    afterSequence: 0, clientState: .fixture())

                let noteId = try #require(UUID(uuidString: PersonalNoteSync.noteId))
                let kinds: [SyncedPersonalNoteReading.Kind] = [
                    .added(personalNoteId: noteId),
                    .replaced(personalNoteId: noteId, previousBody: "肉は苦手"),
                    .removed(personalNoteId: noteId, previousBody: nil),
                    .asked(personalNoteId: noteId, body: "痛風がある"),
                    .declined,
                    .undone,
                ]
                let changes = try kinds.enumerated().map { index, kind in
                    SyncedPersonalNoteReading.Change(
                        id: try #require(
                            UUID(uuidString: PersonalNoteSync.changeId(index + 1))),
                        kind: kind)
                }
                #expect(
                    result
                        == .pulled(
                            SyncChangesPage(
                                changes: [
                                    .personalNote(
                                        SyncedPersonalNote(
                                            id: noteId, body: "魚は苦手",
                                            addedAt: Date(
                                                timeIntervalSince1970: 1_792_368_000.123))),
                                    .personalNoteDeletion(personalNoteId: noteId),
                                    .personalNoteReading(
                                        SyncedPersonalNoteReading(
                                            sentTextId: try #require(
                                                UUID(uuidString: PersonalNoteSync.sentTextId)),
                                            changes: changes)),
                                ],
                                hasMore: false,
                                nextAfterSequence: 3,
                                startedOn: "2026-09-29"
                            )))
            }
        }
    }
}
