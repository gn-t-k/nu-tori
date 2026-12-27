import Foundation
import NuToriCore
import Testing

@Suite("書く欄の上の1行")
struct ComposerRowTests {
    private static func row(
        for draft: ComposerDraft, candidates: [UsualDishCandidate], fieldFocused: Bool = true,
        capture: ComposerDraftKeeper.Capture = .live, requiresSubscription: Bool = false
    ) -> ComposerRow {
        ComposerRow(
            for: draft, fieldFocused: fieldFocused, capture: capture, usualDishes: candidates,
            filter: UsualDishFilter(reading: { _ in nil }),
            requiresSubscription: requiresSubscription)
    }

    private static func draft(typed text: String) -> ComposerDraft {
        ComposerDraft(mealId: UUID(), text: TextDraft(text: text), photos: [])
    }

    @Suite("いつもの料理が 22 件あり、書く欄に入力先があるとき")
    struct Focused {
        let candidates: [UsualDishCandidate]

        init() throws {
            candidates = try UsualDishCandidate.named(
                (1...20).map { "作り置き\($0)" } + ["プロテイン", "プロテインバー"])
        }

        @Test("何も打っていなければ、プリセットの代わりに上から 20 件を出すこと")
        func showsTopCandidates() {
            #expect(
                ComposerRowTests.row(for: .empty(), candidates: candidates)
                    == .usualDishes(Array(candidates.prefix(20))))
            #expect(
                ComposerRowTests.row(
                    for: ComposerRowTests.draft(typed: " \n"), candidates: candidates)
                    == .usualDishes(Array(candidates.prefix(20))))
        }

        @Test("打つと、21 件目以降も含めて絞ること")
        func filtersAll() {
            #expect(
                ComposerRowTests.row(
                    for: ComposerRowTests.draft(typed: "ぷろ"), candidates: candidates)
                    == .usualDishes([candidates[20], candidates[21]]))
        }

        @Test("載せた料理を候補から外すこと")
        func omitsAttached() {
            var draft = ComposerDraft.empty()
            draft.attach(candidates[20])
            draft.text = TextDraft(text: "ぷろ")

            #expect(
                ComposerRowTests.row(for: draft, candidates: candidates)
                    == .usualDishes([candidates[21]]))
        }

        @Test("当たる候補が無ければ、何も出さないこと")
        func hidesWithoutMatch() {
            #expect(
                ComposerRowTests.row(
                    for: ComposerRowTests.draft(typed: "昼は親子丼"), candidates: candidates) == .hidden)
        }

        @Test("20 品を載せたら、候補を出さないこと")
        func hidesWhenFull() {
            var draft = ComposerDraft.empty()
            for candidate in candidates.prefix(20) {
                draft.attach(candidate)
            }
            draft.text = TextDraft(text: "ぷろ")

            #expect(ComposerRowTests.row(for: draft, candidates: candidates) == .hidden)
        }

        @Test("写真が載っていれば、何も出さないこと")
        func hidesWithPhoto() {
            let draft = ComposerDraft(
                mealId: UUID(), text: .empty, photos: [.takenAtLunch()])

            #expect(ComposerRowTests.row(for: draft, candidates: candidates) == .hidden)
        }

        @Test("写真が届くのを待つあいだと確かめるあいだは、候補を出さずプリセットを出すこと")
        func showsPresetsWhileCapturing() {
            #expect(
                ComposerRowTests.row(for: .empty(), candidates: candidates, capture: .taking)
                    == .presets)
            #expect(
                ComposerRowTests.row(
                    for: .empty(), candidates: candidates, capture: .reviewing(.takenAtLunch()))
                    == .presets)
        }

        @Test("撮れなかったあとは、候補を出すこと")
        func showsAfterFailedCapture() {
            #expect(
                ComposerRowTests.row(for: .empty(), candidates: candidates, capture: .failed)
                    == .usualDishes(Array(candidates.prefix(20))))
        }
    }

    @Suite("書く欄に入力先が無いとき")
    struct NotFocused {
        @Test("候補を出さず、欄が空のあいだだけプリセットを出すこと")
        func showsPresets() throws {
            let candidates = try UsualDishCandidate.named(["プロテイン"])

            #expect(
                ComposerRowTests.row(for: .empty(), candidates: candidates, fieldFocused: false)
                    == .presets)
            #expect(
                ComposerRowTests.row(
                    for: ComposerRowTests.draft(typed: "ぷろ"), candidates: candidates,
                    fieldFocused: false)
                    == .hidden)
        }
    }

    @Suite("いつもの料理が無いとき")
    struct NoUsualDishes {
        @Test("入力先があっても、プリセットを出すこと")
        func showsPresets() {
            #expect(ComposerRowTests.row(for: .empty(), candidates: []) == .presets)
        }
    }

    @Suite("サブスクリプションが切れているとき")
    struct SubscriptionExpired {
        @Test("いつもの料理があっても、サブスクリプションが要ることを出すこと")
        func asksForSubscription() throws {
            #expect(
                ComposerRowTests.row(
                    for: .empty(), candidates: try UsualDishCandidate.named(["プロテイン"]),
                    requiresSubscription: true) == .subscriptionRequired)
        }
    }
}
