import Foundation
import NuToriCore
import Testing

@Suite("入力欄の下書き")
struct ComposerDraftTests {
    static func draft(typed text: String, photoCount: Int) -> ComposerDraft {
        ComposerDraft(
            mealId: UUID(), text: TextDraft(text: text),
            photos: (0..<photoCount).map { _ in .takenAtLunch() })
    }

    @Suite("写真も文も無いとき")
    struct Empty {
        let draft = ComposerDraft.empty()

        @Test("送れず、プリセットを出すこと")
        func showsPresets() {
            #expect(!draft.canSend)
            #expect(draft.showsPresets)
        }
    }

    @Suite("写真が1枚で、文が空のとき")
    struct PhotoOnly {
        let draft = ComposerDraftTests.draft(typed: "", photoCount: 1)

        @Test("送れること")
        func canSend() {
            #expect(draft.canSend)
        }

        @Test("プリセットを出さず、写真をまだ足せること")
        func hidesPresets() {
            #expect(!draft.showsPresets)
            #expect(draft.canAddPhoto)
        }

        @Test("添えた文を持たないこと")
        func hasNoCaption() {
            #expect(draft.caption == nil)
        }
    }

    @Suite("写真に、前後に空白のある文を添えたとき")
    struct Captioned {
        @Test("空白を除いた文を添えること")
        func trimsCaption() {
            #expect(
                ComposerDraftTests.draft(typed: " ご飯は半分残した\n", photoCount: 1).caption
                    == "ご飯は半分残した")
        }
    }

    @Suite("写真に添えた文の長さが上限のとき")
    struct LengthLimit {
        @Test("500 字なら送れること")
        func sendsFiveHundred() {
            let draft = ComposerDraftTests.draft(
                typed: String(repeating: "あ", count: 500), photoCount: 1)
            #expect(draft.canSend)
        }

        @Test("501 字なら送れず、1 字多いと出すこと")
        func refusesFiveHundredOne() {
            let draft = ComposerDraftTests.draft(
                typed: String(repeating: "あ", count: 501), photoCount: 1)
            #expect(!draft.canSend)
            #expect(draft.lengthNotice == .over(1))
        }
    }

    @Suite("写真が4枚のとき")
    struct Full {
        var draft = ComposerDraftTests.draft(typed: "", photoCount: 4)

        @Test("もう足せないこと")
        func cannotAdd() {
            #expect(!draft.canAddPhoto)
        }

        @Test("1枚外すと、また足せること")
        mutating func canAddAfterRemoving() {
            draft.removePhoto(id: draft.photos[0].id)
            #expect(draft.canAddPhoto)
        }
    }
}
