import Foundation
import NuToriCore
import Testing

@Suite("入力欄の書く欄")
struct TextDraftTests {
    @Suite("何も書いていないとき")
    struct Empty {
        let draft: TextDraft

        init() {
            draft = TextDraft.empty
        }

        @Test("送れないこと")
        func cannotSend() {
            #expect(!draft.canSend)
        }

        @Test("残りの字数を出さないこと")
        func hidesRemaining() {
            #expect(draft.lengthNotice == nil)
        }
    }

    @Suite("空白と改行だけを書いたとき")
    struct OnlyWhitespace {
        let draft: TextDraft

        init() {
            draft = TextDraft(text: " \n　")
        }

        @Test("送れないこと")
        func cannotSend() {
            #expect(!draft.canSend)
        }
    }

    @Suite("前後の空白を除いて 450 字のとき")
    struct FourHundredFifty {
        let draft: TextDraft

        init() {
            draft = TextDraft(text: " " + String(repeating: "あ", count: 450) + "\n")
        }

        @Test("送れること")
        func canSend() {
            #expect(draft.canSend)
        }

        @Test("残りの字数をまだ出さないこと")
        func hidesRemaining() {
            #expect(draft.lengthNotice == nil)
        }
    }

    @Suite("451 字のとき")
    struct FourHundredFiftyOne {
        let draft: TextDraft

        init() {
            draft = TextDraft(text: String(repeating: "あ", count: 451))
        }

        @Test("残りを 49 字と出すこと")
        func showsRemaining() {
            #expect(draft.lengthNotice == .remaining(49))
        }
    }

    @Suite("前後の空白を除いて 500 字のとき")
    struct FiveHundred {
        let draft: TextDraft

        init() {
            draft = TextDraft(text: "  " + String(repeating: "あ", count: 500) + " ")
        }

        @Test("送れること")
        func canSend() {
            #expect(draft.canSend)
        }

        @Test("残りを 0 字と出すこと")
        func showsZero() {
            #expect(draft.lengthNotice == .remaining(0))
        }
    }

    @Suite("501 字のとき")
    struct FiveHundredOne {
        let draft: TextDraft

        init() {
            draft = TextDraft(text: String(repeating: "あ", count: 501))
        }

        @Test("送れないこと")
        func cannotSend() {
            #expect(!draft.canSend)
        }

        @Test("1 字多いと出すこと")
        func showsOver() {
            #expect(draft.lengthNotice == .over(1))
        }
    }

    @Suite("見た目の1字が2つのコードポイントの国旗を 251 個書いたとき")
    struct TwoCodePointFlags {
        let draft: TextDraft

        init() {
            // 🇯🇵 は2つのコードポイント（地域の指示記号）で、見た目は1字
            draft = TextDraft(text: String(repeating: "🇯🇵", count: 251))
        }

        @Test("サーバーと同じくコードポイントで数え、送れないこと")
        func cannotSend() {
            #expect(!draft.canSend)
        }

        @Test("多い字数もコードポイントで数えること")
        func countsOverInCodePoints() {
            #expect(draft.lengthNotice == .over(2))
        }
    }

    @Suite("前後に空白のある文を書いたとき")
    struct WrittenWithWhitespace {
        let draft: TextDraft

        init() {
            draft = TextDraft(text: "  朝はトースト\n")
        }

        @Test("送ったときの出来事に、前後の空白を除いた字数だけを載せること")
        func sentEventCarriesLength() {
            #expect(draft.sentEvent == .textSent(length: 6))
        }
    }
}
