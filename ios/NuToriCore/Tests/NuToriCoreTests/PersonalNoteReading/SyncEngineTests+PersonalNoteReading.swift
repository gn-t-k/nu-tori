import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("覚えるかの問いに答える・会話からの変更を元に戻す")
    struct SettlePersonalNoteChange {
        let store: SyncBoxMock<RecordCacheMock>
        let transport: ClientTransportMock
        let engine: SyncEngine
        let sentTextId = UUID()
        let changeId = UUID()
        let noteId = UUID()

        init() throws {
            store = try .ok()
            transport = .sync()
            engine = .fixture(store: store, transport: transport)
        }

        private func cache(_ kind: PersonalNoteReading.Kind) {
            store.cache.personalNoteReadingCache.upsert(
                PersonalNoteReading(
                    sentTextId: sentTextId, changes: [.init(id: changeId, kind: kind)]))
        }

        private var kinds: [PersonalNoteReading.Kind] {
            store.cache.personalNoteReadingCache.all().flatMap { $0.changes.map(\.kind) }
        }

        @Test("「覚える」と答えると、その場で一覧に足し、答えを送ること")
        func remembers() async throws {
            cache(.asked(personalNoteId: noteId, body: "痛風がある"))

            _ = try await engine.apply(
                .answerPersonalNoteQuestion(changeId: changeId, remembers: true), in: .gmt)
            _ = try await engine.sync()

            let write = try #require(transport.pushBodies.first?.writes.first)
            #expect(kinds == [.added(personalNoteId: noteId)])
            #expect(
                store.cache.personalNoteCache.all().map { [$0.id.uuidString, $0.body] }
                    == [[noteId.uuidString, "痛風がある"]])
            #expect(
                write
                    == .answerPersonalNoteQuestion(
                        writeId: write.writeId, sentTextId: sentTextId, changeId: changeId,
                        remembers: true))
        }

        @Test("「覚えない」と答えると、ほかの文章で聞いていることも閉じ、病名なども覚える設定をその場でオフにすること")
        func declinesAll() async throws {
            cache(.asked(personalNoteId: noteId, body: "痛風がある"))
            store.cache.personalNoteReadingCache.upsert(
                PersonalNoteReading(
                    sentTextId: UUID(),
                    changes: [
                        .init(id: UUID(), kind: .asked(personalNoteId: UUID(), body: "薬を飲んでいる"))
                    ]))

            _ = try await engine.apply(
                .answerPersonalNoteQuestion(changeId: changeId, remembers: false), in: .gmt)

            #expect(kinds == [.declined, .declined])
            #expect(store.settings?.remembersHealthConditions == false)
            #expect(store.cache.personalNoteCache.all().isEmpty)
            #expect(store.entries.count == 1)
        }

        @Test("病名なども覚える設定をオンにした書き込みを送る前に「覚えない」と答えても、その場でオフにすること")
        func declinesOverUnsentSetting() async throws {
            cache(.asked(personalNoteId: noteId, body: "痛風がある"))

            _ = try await engine.apply(.setRemembersHealthConditions(true), in: .gmt)
            _ = try await engine.apply(
                .answerPersonalNoteQuestion(changeId: changeId, remembers: false), in: .gmt)

            #expect(store.settings?.remembersHealthConditions == false)
        }

        @Test("「覚えない」の答えを送る前に届いた前の設定で、オンに戻さないこと")
        func keepsUnsentDecline() async throws {
            cache(.asked(personalNoteId: noteId, body: "痛風がある"))
            _ = try await engine.apply(
                .answerPersonalNoteQuestion(changeId: changeId, remembers: false), in: .gmt)

            try await store.apply(
                SyncBoxResult(changes: [
                    .accountSettings(
                        .init(
                            id: AccountSettings.id(forAccountId: SyncEngine.fixtureAccountId),
                            sendsUsageData: true, showsMealFeedback: nil,
                            remembersFromConversation: nil, remembersHealthConditions: true,
                            remindsMeals: nil, remindsWeight: nil))
                ]))

            #expect(store.settings?.remembersHealthConditions == false)
        }

        @Test("書き換えを元に戻すと、その場で前の文にすること")
        func undoesReplacement() async throws {
            store.cache.personalNoteCache.upsert(
                PersonalNote(id: noteId, body: "コーヒーは飲まない", addedAt: .distantPast))
            cache(.replaced(personalNoteId: noteId, previousBody: "コーヒーは朝だけ"))

            _ = try await engine.apply(.undoPersonalNoteChange(changeId: changeId), in: .gmt)
            _ = try await engine.sync()

            let write = try #require(transport.pushBodies.first?.writes.first)
            #expect(kinds == [.undone])
            #expect(
                store.cache.personalNoteCache.all() == [
                    PersonalNote(id: noteId, body: "コーヒーは朝だけ", addedAt: .distantPast)
                ])
            #expect(
                write
                    == .undoPersonalNoteChange(
                        writeId: write.writeId, sentTextId: sentTextId, changeId: changeId))
        }

        @Test("会話が書き換えたものを一覧で自分で直すと、その場で元に戻せなくすること")
        func rewritingForgetsPreviousBody() async throws {
            let note = PersonalNote(id: noteId, body: "コーヒーは飲まない", addedAt: .distantPast)
            store.cache.personalNoteCache.upsert(note)
            cache(.replaced(personalNoteId: noteId, previousBody: "コーヒーは朝だけ"))

            _ = try await engine.apply(.rewritePersonalNote(note, to: "コーヒーは昼まで"), in: .gmt)

            #expect(kinds == [.replaced(personalNoteId: noteId, previousBody: nil)])
        }

        @Test("もう元に戻せない変更は、戻そうとしても書かないこと")
        func ignoresUndoWithoutPreviousBody() async throws {
            cache(.removed(personalNoteId: noteId, previousBody: nil))

            #expect(
                try await engine.apply(.undoPersonalNoteChange(changeId: changeId), in: .gmt)
                    == .unwritten)
            #expect(store.entries.isEmpty)
        }
    }
}
