import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("食後のフィードバックの下の、知りたいことの問いに答える")
    struct AnswerMealFeedbackQuestion {
        @Suite("まだ答えていないとき")
        struct Unanswered {
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine

            init() throws {
                store = try .ok()
                transport = .sync()
                engine = .fixture(store: store, transport: transport)
            }

            private func noteBodies(afterAnswering interest: MealFeedbackInterest) async throws
                -> [String]
            {
                _ = try await engine.apply(
                    .answerMealFeedbackQuestion(.interest(interest)), in: .gmt)
                return store.cache.personalNoteCache.all().map(\.body)
            }

            @Test("どれくらい食べていいかを選ぶと、それを覚えていることに足すこと")
            func notesEnergy() async throws {
                #expect(
                    try await noteBodies(afterAnswering: .energy) == ["食後は、どれくらい食べていいかを知りたい"])
            }

            @Test("たんぱく質・脂質・炭水化物のバランスを選ぶと、それを覚えていることに足すこと")
            func notesBalance() async throws {
                #expect(
                    try await noteBodies(afterAnswering: .balance)
                        == ["食後は、たんぱく質・脂質・炭水化物のバランスを知りたい"])
            }

            @Test("細かい栄養を選ぶと、それを覚えていることに足すこと")
            func notesMicronutrients() async throws {
                #expect(
                    try await noteBodies(afterAnswering: .micronutrients)
                        == ["食後は、体調や腸活、ビタミンなどの細かい栄養について知りたい"])
            }

            @Test("自分で書いた文は、前後の空白を除いて、書いたまま覚えていることに足すこと")
            func notesWritten() async throws {
                #expect(
                    try await noteBodies(afterAnswering: .written(" 腸活したい。鉄分も気になる\n"))
                        == ["腸活したい。鉄分も気になる"])
            }

            @Test("覚えていることを足す書き込みと設定をオンにする書き込みを、1回で送り待ちに入れて送ること")
            func enqueuesNoteAndSettingTogether() async throws {
                let outcome = try await engine.apply(
                    .answerMealFeedbackQuestion(.interest(.energy)), in: .gmt)

                #expect(outcome == .written(recordCount: 1))
                #expect(store.settings == .fixture(sendsUsageData: true, showsMealFeedback: true))
                #expect(store.saves.first == .pending(added: 2, removed: 0))

                _ = try await engine.sync()

                let note = try #require(store.cache.personalNoteCache.all().first)
                let writes = try #require(transport.pushBodies.first?.writes)
                try #require(writes.count == 2)
                #expect(
                    writes == [
                        .createPersonalNote(
                            writeId: writes[0].writeId, personalNoteId: note.id, body: note.body),
                        .updateMealFeedbackSetting(
                            writeId: writes[1].writeId,
                            settingsId: AccountSettings.id(
                                forAccountId: SyncEngine.fixtureAccountId),
                            showsMealFeedback: true),
                    ])
            }

            @Test("何も出さないを選ぶと、設定をオフにするだけで、覚えていることは足さないこと")
            func turnsOffWithoutNote() async throws {
                let outcome = try await engine.apply(
                    .answerMealFeedbackQuestion(.nothing), in: .gmt)

                #expect(outcome == .written(recordCount: 1))
                #expect(store.settings == .fixture(sendsUsageData: true, showsMealFeedback: false))
                #expect(store.cache.personalNoteCache.all().isEmpty)
                #expect(
                    store.pendingAccountSettings.map(\.write) == [.updatingMealFeedback(false)])
                #expect(store.entries.count == 1)
            }
        }

        @Suite("覚えていることに足せないとき")
        struct CannotAddNote {
            private func expectOnlySetting(
                answering interest: MealFeedbackInterest, with notes: [PersonalNote]
            ) async throws {
                let store = try SyncBoxMock<RecordCacheMock>.ok()
                for note in notes {
                    store.cache.personalNoteCache.upsert(note)
                }
                let engine = SyncEngine.fixture(store: store, transport: .sync())

                let outcome = try await engine.apply(
                    .answerMealFeedbackQuestion(.interest(interest)), in: .gmt)

                #expect(outcome == .written(recordCount: 1))
                #expect(Set(store.cache.personalNoteCache.all()) == Set(notes))
                #expect(
                    store.pendingAccountSettings.map(\.write) == [.updatingMealFeedback(true)])
                #expect(store.entries.count == 1)
            }

            @Test("同じ文がもうあれば、重ねて足さず、設定だけをオンにすること")
            func skipsSameBody() async throws {
                let note = PersonalNote(
                    id: UUID(), body: "食後は、どれくらい食べていいかを知りたい", addedAt: SyncEngine.fixtureNow)

                try await expectOnlySetting(answering: .energy, with: [note])
                try await expectOnlySetting(
                    answering: .written("食後は、どれくらい食べていいかを知りたい "), with: [note])
            }

            @Test("もう 50 件あれば、設定だけをオンにすること")
            func skipsWhenCountIsFull() async throws {
                try await expectOnlySetting(
                    answering: .balance, with: PersonalNoteListTests.notes(50))
            }

            @Test("全部で 5,000 字を超えるなら、設定だけをオンにすること")
            func skipsWhenTotalLengthIsFull() async throws {
                try await expectOnlySetting(
                    answering: .micronutrients,
                    with: PersonalNoteListTests.notes(lengths: Array(repeating: 500, count: 10)))
            }
        }
    }
}
