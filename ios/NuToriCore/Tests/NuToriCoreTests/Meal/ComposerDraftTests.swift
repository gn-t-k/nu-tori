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

    @Suite("いつもの料理を載せたとき")
    struct UsualDishAttached {
        let candidates: [UsualDishCandidate]
        var draft = ComposerDraft.empty()

        init() throws {
            candidates = try UsualDishCandidate.named((1...21).map { "料理\($0)" })
            draft.text = TextDraft(text: "料理")
            draft.attach(candidates[0])
        }

        @Test("絞るために打った文字を消し、文が無くても送れること")
        func clearsTypedText() {
            #expect(draft.usualDishes.map(\.candidate) == [candidates[0]])
            #expect(draft.text == .empty)
            #expect(draft.canSend)
            #expect(!draft.isBlank)
        }

        @Test("同じ名前の料理を、もう一度は載せないこと")
        mutating func ignoresSameName() throws {
            draft.attach(try #require(UsualDishCandidate.named(["料理1"]).first))

            #expect(draft.usualDishes.count == 1)
        }

        @Test("元の料理を消していつもの料理から無くなったら、載せた料理からも外すこと")
        mutating func dropsGoneDish() {
            draft.attach(candidates[1])
            draft.updateUsualDishes(to: Array(candidates.dropFirst()))

            #expect(draft.usualDishes.map(\.candidate) == [candidates[1]])
        }

        @Test("同じ名前の新しい料理に替わったら、載せた料理もそれに替え、絞って載せたことは残すこと")
        mutating func followsNewestDish() throws {
            let newest = try UsualDishCandidate.named(["料理1"])
            draft.updateUsualDishes(to: newest)

            #expect(draft.usualDishes.map(\.candidate) == newest)
            #expect(draft.usualDishes.map(\.filtered) == [true])
        }

        @Test("外すと、もとの空の下書きに戻ること")
        mutating func detaches() {
            draft.removeUsualDish(id: candidates[0].dish.id)

            #expect(draft.isBlank)
            #expect(!draft.canSend)
        }

        @Test("続けて書いた文が 500 字を超えたら送れないこと")
        mutating func refusesOverLimit() {
            draft.text = TextDraft(text: String(repeating: "あ", count: 500))
            #expect(draft.canSend)
            draft.text = TextDraft(text: String(repeating: "あ", count: 501))
            #expect(!draft.canSend)
        }

        @Test("20 品を超えて載せないこと")
        mutating func limitsCount() {
            for candidate in candidates.dropFirst() {
                draft.attach(candidate)
            }

            #expect(draft.usualDishes.map(\.candidate) == Array(candidates.prefix(20)))
        }
    }
}
