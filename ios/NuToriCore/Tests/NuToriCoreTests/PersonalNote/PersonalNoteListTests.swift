import Foundation
import NuToriCore
import Testing

@Suite("覚えていることの一覧")
struct PersonalNoteListTests {
    static func notes(_ count: Int) -> [PersonalNote] {
        (0..<count).map {
            PersonalNote(
                id: UUID(), body: "\($0)", addedAt: Date(timeIntervalSince1970: Double($0)))
        }
    }

    @Test("前に空白がある100字を貼っても、末尾の字を落とさないこと")
    func keepsWholeBodyAfterLeadingSpace() {
        let typed = " " + String(repeating: "あ", count: 100)

        #expect(PersonalNote.bodyFieldText(typed: typed) == typed)
        #expect(PersonalNote.bodyFieldText(typed: typed + "い") == typed)
    }

    @Suite("あとに足したものから渡したとき")
    struct Unsorted {
        let list: PersonalNoteList

        init() {
            let notes = PersonalNoteListTests.notes(3)
            list = PersonalNoteList(
                notes: notes.reversed(),
                undelivered: UndeliveredRecords(records: [
                    .init(kind: .personalNote, id: notes[2].id)
                ]))
        }

        @Test("足した順に並べること")
        func sortsByAddedAt() {
            #expect(list.items.map(\.note.body) == ["0", "1", "2"])
        }

        @Test("まだサーバーに届いていないものだけに印を付けること")
        func marksUndelivered() {
            #expect(list.items.map(\.isUndelivered) == [false, false, true])
        }
    }

    @Suite("数の上限")
    struct Limit {
        @Test("49 個までなら足せて、50 個あると足せないこと")
        func stopsAtLimit() {
            #expect(
                PersonalNoteList(notes: PersonalNoteListTests.notes(49), undelivered: .none).canAdd)
            #expect(
                !PersonalNoteList(notes: PersonalNoteListTests.notes(50), undelivered: .none)
                    .canAdd)
        }
    }
}
