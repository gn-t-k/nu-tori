import Foundation
import NuToriCore
import Testing

extension TimelineTests {
    @Suite("会話から覚えたことを、タイムラインに並べる")
    struct PlacingPersonalNoteReading {
        let sentText: SentText
        let note = PersonalNote(id: UUID(), body: "えびは食べられない", addedAt: .distantPast)

        init() throws {
            sentText = try .fixture("えびは食べられない", sentAt: "2026-11-02T10:00:00+09:00")
        }

        private func items(
            _ kinds: [PersonalNoteReading.Kind], notes: [PersonalNote] = [], replied: Bool = true,
            remembering: RememberingSetting = RememberingSetting(nil)
        ) throws -> [Timeline.Item] {
            let snapshot = try TimelineSnapshot.fixture(
                conversation: Timeline.Conversation(
                    sentTexts: [sentText],
                    statuses: [
                        sentText.id: SentTextStatus(
                            classification: .conversation, reply: replied ? .replied : .awaiting)
                    ],
                    replies: replied
                        ? [
                            AiUtterance(
                                id: UUID(), body: "鮭はどうでしょう", sentTextId: sentText.id, mealIds: [])
                        ]
                        : [],
                    streams: [:]),
                personalNoteReadings: [
                    PersonalNoteReading(
                        sentTextId: sentText.id,
                        changes: kinds.map { .init(id: UUID(), kind: $0) })
                ],
                personalNotes: notes, remembering: remembering)
            return try #require(snapshot.timeline).days.flatMap(\.items)
        }

        private func contents(
            _ kinds: [PersonalNoteReading.Kind], notes: [PersonalNote] = [],
            remembering: RememberingSetting = RememberingSetting(nil)
        ) throws -> [PersonalNoteReadingItem.Line.Content] {
            try items(kinds, notes: notes, remembering: remembering).flatMap {
                item -> [PersonalNoteReadingItem.Line.Content] in
                if case .personalNoteReading(let reading) = item {
                    reading.lines.map(\.content)
                } else {
                    []
                }
            }
        }

        @Test("返事のすぐ下に、AI の発言として並べること")
        func belowReply() throws {
            let items = try items([.added(personalNoteId: note.id)], notes: [note])

            #expect(items.map(\.speaker) == [.me, .ai, .ai])
            #expect(items.last?.id == "personal-note-reading-\(sentText.id.uuidString)")
        }

        @Test("覚えることの説明は、はじめて読み取った文章の下にだけ付けること")
        func introducesOnce() throws {
            let later = try SentText.fixture("お酒は飲まない", sentAt: "2026-11-02T11:00:00+09:00")
            let snapshot = try TimelineSnapshot.fixture(
                conversation: Timeline.Conversation(
                    sentTexts: [later, sentText],
                    statuses: Dictionary(
                        uniqueKeysWithValues: [later, sentText].map {
                            ($0.id, SentTextStatus(classification: .conversation, reply: .replied))
                        }),
                    replies: [later, sentText].map {
                        AiUtterance(
                            id: UUID(), body: "わかりました", sentTextId: $0.id, mealIds: [])
                    },
                    streams: [:]),
                personalNoteReadings: [later, sentText].map {
                    PersonalNoteReading(
                        sentTextId: $0.id,
                        changes: [
                            .init(
                                id: UUID(),
                                kind: .asked(personalNoteId: UUID(), body: "痛風がある"))
                        ])
                })

            let introduced = try #require(snapshot.timeline).days.flatMap(\.items).compactMap {
                item -> UUID? in
                guard case .personalNoteReading(let reading) = item, reading.introducesRemembering
                else { return nil }
                return reading.sentTextId
            }
            #expect(introduced == [sentText.id])
        }

        @Test("返事が届くまでは並べないこと")
        func hiddenUntilReplied() throws {
            let items = try items(
                [.added(personalNoteId: note.id)], notes: [note], replied: false)

            #expect(items.map(\.speaker) == [.me])
        }

        @Test("覚えたことは、一覧の今の文で出すこと")
        func remembered() throws {
            #expect(
                try contents([.added(personalNoteId: note.id)], notes: [note])
                    == [.remembered("えびは食べられない")])
        }

        @Test("覚えたあとに消したものは、並べないこと")
        func deletedNote() throws {
            #expect(try items([.added(personalNoteId: note.id)]).map(\.speaker) == [.me, .ai])
        }

        @Test("書き換えと削除は、元に戻せるあいだは前の文を出すこと")
        func undoable() throws {
            #expect(
                try contents(
                    [
                        .replaced(personalNoteId: note.id, previousBody: "えびは苦手"),
                        .removed(personalNoteId: UUID(), previousBody: "お酒は飲まない"),
                    ], notes: [note])
                    == [.replaced(from: "えびは苦手", to: "えびは食べられない"), .removed("お酒は飲まない")])
        }

        @Test("元に戻せなくなったら、書き換えは今の文だけを出し、削除は並べないこと")
        func noLongerUndoable() throws {
            #expect(
                try contents(
                    [
                        .replaced(personalNoteId: note.id, previousBody: nil),
                        .removed(personalNoteId: UUID(), previousBody: nil),
                    ], notes: [note])
                    == [.remembered("えびは食べられない")])
        }

        @Test("2つ聞いて断ったら、断った知らせは1つだけ出すこと")
        func declinedOnce() throws {
            #expect(
                try contents([.declined, .declined])
                    == [.declined(remembersOnlyPreferences: false)])
        }

        @Test("断って病名などを覚えない設定になっていれば、好みは覚えると伝えること")
        func declinedKeepsPreferences() throws {
            #expect(
                try contents(
                    [.declined],
                    remembering: RememberingSetting(
                        remembersFromConversation: true, remembersHealthConditions: false))
                    == [.declined(remembersOnlyPreferences: true)])
        }

        @Test("断ったあとに会話から覚えるのを止めたら、好みは覚えると伝えないこと")
        func declinedAndNotRemembering() throws {
            #expect(
                try contents(
                    [.declined],
                    remembering: RememberingSetting(
                        remembersFromConversation: false, remembersHealthConditions: false))
                    == [.declined(remembersOnlyPreferences: false)])
        }
    }
}
