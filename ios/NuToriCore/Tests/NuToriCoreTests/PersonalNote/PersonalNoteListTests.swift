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

    static func notes(lengths: [Int]) -> [PersonalNote] {
        lengths.enumerated().map { index, length in
            PersonalNote(
                id: UUID(), body: String(repeating: "あ", count: length),
                addedAt: Date(timeIntervalSince1970: Double(index)))
        }
    }

    @Test("前に空白がある500字を貼っても、末尾の字を落とさないこと")
    func keepsWholeBodyAfterLeadingSpace() {
        let typed = " " + String(repeating: "あ", count: 500)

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
    struct CountLimit {
        private func list(_ count: Int) -> PersonalNoteList {
            PersonalNoteList(notes: PersonalNoteListTests.notes(count), undelivered: .none)
        }

        @Test("49 件までなら足せて、50 件あると足せないこと")
        func stopsAddingAtLimit() {
            #expect(list(49).exceededLimitForAdding == nil)
            #expect(list(50).exceededLimitForAdding == .count)
        }

        @Test("会話からの削除を元に戻して 51 件になっても、書き換えて長くできること")
        func allowsRewritingOverLimit() {
            let list = list(51)

            #expect(list.exceededLimit(saving: "長くした文", over: list.items[0].note) == nil)
        }
    }

    @Suite("全部で 5,000 字まで、あと 100 字のとき")
    struct TotalLengthLimit {
        let list = PersonalNoteList(
            notes: PersonalNoteListTests.notes(
                lengths: [400] + Array(repeating: 500, count: 9)), undelivered: .none)

        @Test("100 字までなら足せて、101 字は足せないこと")
        func stopsAddingOverLimit() {
            #expect(
                list.exceededLimit(saving: String(repeating: "い", count: 100), over: nil) == nil)
            #expect(
                list.exceededLimit(saving: String(repeating: "い", count: 101), over: nil)
                    == .totalLength)
        }

        @Test("前後の空白は数えず、絵文字はコードポイントの数で数えること")
        func countsTrimmedCodePoints() {
            #expect(
                list.exceededLimit(
                    saving: " " + String(repeating: "い", count: 100) + "\n", over: nil) == nil)
            #expect(
                list.exceededLimit(saving: String(repeating: "👨‍👩‍👧", count: 20), over: nil) == nil)
            #expect(
                list.exceededLimit(saving: String(repeating: "👨‍👩‍👧", count: 21), over: nil)
                    == .totalLength)
        }

        @Test("書き換えは、元の文の分を除いて数えること")
        func rewritingReplacesOwnLength() {
            let note = list.items[0].note

            #expect(
                list.exceededLimit(saving: String(repeating: "い", count: 500), over: note) == nil)
            #expect(
                list.exceededLimit(saving: String(repeating: "い", count: 501), over: note)
                    == .totalLength)
        }
    }

    @Suite("もう全部で 5,000 字を超えているとき")
    struct OverTotalLengthLimit {
        let list = PersonalNoteList(
            notes: PersonalNoteListTests.notes(lengths: Array(repeating: 500, count: 11)),
            undelivered: .none)

        @Test("短くする書き換えはでき、長くする書き換えと追加はできないこと")
        func allowsOnlyShortening() {
            let note = list.items[0].note

            #expect(
                list.exceededLimit(saving: String(repeating: "い", count: 499), over: note) == nil)
            #expect(
                list.exceededLimit(saving: String(repeating: "い", count: 501), over: note)
                    == .totalLength)
            #expect(list.exceededLimit(saving: "魚", over: nil) == .totalLength)
        }
    }
}
