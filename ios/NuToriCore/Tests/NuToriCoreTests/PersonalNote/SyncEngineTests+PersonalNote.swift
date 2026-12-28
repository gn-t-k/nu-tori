import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("覚えていることを直す")
    struct EditPersonalNote {
        @Suite("まだ何も無いとき")
        struct NoNotes {
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine

            init() throws {
                store = try .ok()
                transport = .sync()
                engine = .fixture(store: store, transport: transport)
            }

            @Test("足すと、前後の空白を除いた文をその場で置き、作る書き込みを送ること")
            func adds() async throws {
                let outcome = try await engine.apply(.addPersonalNote(" えびは食べられない\n"), in: .gmt)
                _ = try await engine.sync()

                let note = try #require(store.cache.personalNoteCache.all().first)
                let write = try #require(transport.pushBodies.first?.writes.first)
                #expect(outcome == .written(recordCount: 1))
                #expect(note.body == "えびは食べられない")
                #expect(
                    write
                        == .createPersonalNote(
                            writeId: write.writeId, personalNoteId: note.id, body: "えびは食べられない"))
            }

            @Test("空白だけの文は、書かないこと")
            func ignoresBlank() async throws {
                let outcome = try await engine.apply(.addPersonalNote("  "), in: .gmt)

                #expect(outcome == .unwritten)
                #expect(store.entries.isEmpty)
            }
        }

        @Suite("1つあるとき")
        struct OneNote {
            let note = PersonalNote(
                id: UUID(), body: "夕飯はコンビニ", addedAt: Date(timeIntervalSince1970: 1_792_368_000))
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine

            init() throws {
                store = try .ok()
                store.cache.personalNoteCache.upsert(note)
                transport = .sync()
                engine = .fixture(store: store, transport: transport)
            }

            @Test("書き換えると、足した時刻を残して文を替え、直す書き込みを送ること")
            func rewrites() async throws {
                _ = try await engine.apply(.rewritePersonalNote(note, to: "夕飯は自炊"), in: .gmt)
                _ = try await engine.sync()

                let write = try #require(transport.pushBodies.first?.writes.first)
                #expect(
                    store.cache.personalNoteCache.all() == [
                        PersonalNote(id: note.id, body: "夕飯は自炊", addedAt: note.addedAt)
                    ])
                #expect(
                    write
                        == .updatePersonalNote(
                            writeId: write.writeId, personalNoteId: note.id, body: "夕飯は自炊"))
            }

            @Test("直しているあいだに会話から消えていたら、新しく足すこと")
            func addsWhenRemovedWhileEditing() async throws {
                store.cache.personalNoteCache.removeAll()

                let outcome = try await engine.apply(
                    .rewritePersonalNote(note, to: "夕飯は自炊"), in: .gmt)

                #expect(outcome == .written(recordCount: 1))
                #expect(store.cache.personalNoteCache.all().map(\.body) == ["夕飯は自炊"])
            }

            @Test("同じ文に書き換えても、書かないこと")
            func ignoresSameBody() async throws {
                let outcome = try await engine.apply(
                    .rewritePersonalNote(note, to: "夕飯はコンビニ "), in: .gmt)

                #expect(outcome == .unwritten)
                #expect(store.entries.isEmpty)
            }

            @Test("消すと、その場で無くなり、消す書き込みを送ること")
            func deletes() async throws {
                _ = try await engine.apply(.deletePersonalNote(note), in: .gmt)
                _ = try await engine.sync()

                let write = try #require(transport.pushBodies.first?.writes.first)
                #expect(store.cache.personalNoteCache.all().isEmpty)
                #expect(
                    write
                        == .deletePersonalNote(writeId: write.writeId, personalNoteId: note.id))
            }
        }

        @Suite("上限の 50 個あるとき")
        struct Full {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine

            init() throws {
                store = try .ok()
                for note in PersonalNoteListTests.notes(50) {
                    store.cache.personalNoteCache.upsert(note)
                }
                engine = .fixture(store: store, transport: .sync())
            }

            @Test("足そうとしても、書かないこと")
            func ignoresAdding() async throws {
                #expect(
                    try await engine.apply(.addPersonalNote("えびは食べられない"), in: .gmt) == .unwritten)
                #expect(store.entries.isEmpty)
            }
        }

        @Suite("全部で 5,000 字あるとき")
        struct FullTotalLength {
            let notes = PersonalNoteListTests.notes(
                lengths: [400, 100] + Array(repeating: 500, count: 9))
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine

            init() throws {
                store = try .ok()
                for note in notes {
                    store.cache.personalNoteCache.upsert(note)
                }
                engine = .fixture(store: store, transport: .sync())
            }

            @Test("足そうとしても、書かないこと")
            func ignoresAdding() async throws {
                #expect(try await engine.apply(.addPersonalNote("魚"), in: .gmt) == .unwritten)
                #expect(store.entries.isEmpty)
            }

            @Test("長くする書き換えは書かず、短くする書き換えは書くこと")
            func rewritesOnlyShorter() async throws {
                let longer = String(repeating: "い", count: 401)
                #expect(
                    try await engine.apply(.rewritePersonalNote(notes[0], to: longer), in: .gmt)
                        == .unwritten)
                #expect(store.entries.isEmpty)

                #expect(
                    try await engine.apply(.rewritePersonalNote(notes[0], to: "魚は苦手"), in: .gmt)
                        == .written(recordCount: 1))
                #expect(store.cache.personalNoteCache.all().map(\.body).contains("魚は苦手"))
            }
        }
    }

    @Suite("会話から覚えるかを保存する")
    struct SavePersonalNoteReadingSetting {
        let store: SyncBoxMock<RecordCacheMock>
        let engine: SyncEngine

        init() throws {
            store = try .ok(
                accountSettings: .fixture(sendsUsageData: false, showsMealFeedback: false))
            engine = .fixture(store: store, transport: .sync())
        }

        @Test("ほかの設定は残してその場で置き、この設定だけを送り待ちに足すこと")
        func keepsOtherSettings() async throws {
            _ = try await engine.apply(.setRemembersFromConversation(false), in: .gmt)

            #expect(
                store.settings
                    == .fixture(
                        sendsUsageData: false, showsMealFeedback: false,
                        remembersFromConversation: false))
            #expect(
                store.pendingAccountSettings.map(\.write) == [.updatingPersonalNoteReading(false)])
        }

        @Test("そのあとほかの設定を変えても、残すこと")
        func isKeptByOtherSettings() async throws {
            _ = try await engine.apply(.setRemembersFromConversation(false), in: .gmt)
            _ = try await engine.apply(.setRemembersHealthConditions(false), in: .gmt)
            _ = try await engine.apply(.setShowsMealFeedback(true), in: .gmt)
            try await engine.setSendsUsageData(true)

            #expect(
                store.settings
                    == .fixture(
                        sendsUsageData: true, showsMealFeedback: true,
                        remembersFromConversation: false, remembersHealthConditions: false))
        }

        @Test("病名なども覚えるかは、ほかの設定を残してその場で置き、この設定だけを送り待ちに足すこと")
        func savesHealthConditions() async throws {
            _ = try await engine.apply(.setRemembersHealthConditions(false), in: .gmt)

            #expect(
                store.settings
                    == .fixture(
                        sendsUsageData: false, showsMealFeedback: false,
                        remembersHealthConditions: false))
            #expect(
                store.pendingAccountSettings.map(\.write) == [.updatingHealthConditionNote(false)])
        }
    }
}
