import Foundation
import NuToriCore
import Testing

@Suite("いつもの料理のシートで選んでいる料理と名前で絞る欄")
struct UsualDishChoicesTests {
    @Suite("候補が 20 件を超えるとき")
    struct ManyCandidates {
        let candidates: [UsualDishCandidate]

        init() throws {
            candidates = try UsualDishCandidate.named(
                (1...19).map { "料理\($0)" } + ["Greek ヨーグルト", "カレーライス", "ＢＣＡＡ ドリンク", "プロテイン 30g"])
        }

        @Test("欄が空のあいだは、上から 20 件を並びの順に出すこと")
        func showsInitiallyShownCountWhenUnfiltered() {
            let choices = UsualDishChoices(candidates: candidates)

            #expect(choices.shownCandidates == Array(candidates.prefix(20)))
        }

        @Test("空白だけを打っても、絞らないこと")
        func ignoresBlankFilter() {
            var choices = UsualDishChoices(candidates: candidates)
            choices.filterText = "  "

            #expect(choices.shownCandidates == Array(candidates.prefix(20)))
        }

        @Test("打つと、21 件目以降も含む持っている候補全部から、打った文字を名前に含むものを並びの順に出すこと")
        func filtersAllCandidatesByName() {
            #expect(shown(filteredBy: "料理1") == ["料理1"] + (10...19).map { "料理\($0)" })
        }

        @Test("大文字小文字を区別しないこと")
        func ignoresCase() {
            #expect(shown(filteredBy: "greek") == ["Greek ヨーグルト"])
        }

        @Test("全角半角を区別しないこと")
        func ignoresWidth() {
            #expect(shown(filteredBy: "bcaa") == ["ＢＣＡＡ ドリンク"])
            #expect(shown(filteredBy: "ｶﾚｰ") == ["カレーライス"])
            #expect(shown(filteredBy: "３０Ｇ") == ["プロテイン 30g"])
        }

        @Test("打った文字の前後の空白を除いて比べること")
        func trimsFilter() {
            #expect(shown(filteredBy: " ヨーグルト ") == ["Greek ヨーグルト"])
        }

        @Test("含む候補が無ければ、何も出さないこと")
        func showsNothingWithoutMatch() {
            #expect(shown(filteredBy: "ハンバーグ").isEmpty)
        }

        @Test("絞っても、選んだ料理は選んだまま残ること")
        func keepsChosenWhileFiltering() throws {
            var choices = UsualDishChoices(candidates: candidates)
            let first = try #require(candidates.first)
            choices.toggle(first)
            choices.filterText = "bcaa"
            let bcaa = try #require(choices.shownCandidates.first)
            choices.toggle(bcaa)
            choices.filterText = ""

            #expect(choices.isChosen(first))
            #expect(choices.chosenCount == 2)
            #expect(choices.selection?.candidates == [first, bcaa])
        }

        @Test("記録する選んだ料理に、絞ったことを添えること")
        func marksSelectionFiltered() throws {
            var choices = UsualDishChoices(candidates: candidates)
            choices.filterText = "bcaa"
            choices.toggle(try #require(choices.shownCandidates.first))
            choices.filterText = ""

            #expect(choices.selection?.filtered == true)
        }
        private func shown(filteredBy filter: String) -> [String] {
            var choices = UsualDishChoices(candidates: candidates)
            choices.filterText = filter
            return choices.shownCandidates.map(\.dish.name)
        }
    }

    @Suite("選ぶ・外す")
    struct Choosing {
        let candidates: [UsualDishCandidate]

        init() throws {
            candidates = try UsualDishCandidate.named((1...21).map { "料理\($0)" })
        }

        @Test("何も選んでいないあいだは、記録する選んだ料理が無いこと")
        func hasNoSelectionUntilChosen() {
            #expect(UsualDishChoices(candidates: candidates).selection == nil)
        }

        @Test("選んだ料理をもう一度押すと外れること")
        func togglesOff() throws {
            var choices = UsualDishChoices(candidates: candidates)
            let first = try #require(candidates.first)
            choices.toggle(first)
            choices.toggle(first)

            #expect(!choices.isChosen(first))
            #expect(choices.selection == nil)
        }

        @Test("選んだ順でなく、シートの並びの順で記録し、絞っていないことを添えること")
        func selectsInSheetOrder() throws {
            var choices = UsualDishChoices(candidates: candidates)
            choices.toggle(candidates[2])
            choices.toggle(candidates[0])

            #expect(
                choices.selection
                    == UsualDishSelection(
                        candidates: [candidates[0], candidates[2]], filtered: false))
        }

        @Test("1回に記録できる 20 品を選んだら、ほかの料理は選べず、選んだ料理は外せること")
        func limitsChosenCount() throws {
            var choices = UsualDishChoices(candidates: candidates)
            for candidate in candidates.prefix(20) {
                choices.toggle(candidate)
            }
            let last = try #require(candidates.last)
            choices.toggle(last)

            #expect(choices.chosenCount == 20)
            #expect(!choices.canToggle(last))
            #expect(!choices.isChosen(last))
            #expect(choices.canToggle(candidates[0]))
        }
    }
}

extension UsualDishCandidate {
    // 推定できた1つの食事の料理を、名前の順にいつもの料理として並べる
    fileprivate static func named(_ names: [String]) throws -> [UsualDishCandidate] {
        let meal = try Meal.fixture(
            eatenAt: "2026-09-22T07:00:00+09:00", sentAt: "2026-09-22T07:01:00+09:00")
        let dishes = names.enumerated().map {
            Dish.fixture(mealId: meal.id, name: $0.element, positionInMeal: $0.offset)
        }
        let card = MealCard(
            meal: meal, status: .estimated, recordedOnThisDevice: false, dishes: dishes,
            ingredients: dishes.map { .fixture(dishId: $0.id, nutrients: [.energyKcal: 100]) },
            dishEstimationStatuses: [:], unsentDishIds: [])
        let candidates = candidates(of: UsualDishes(dishIds: dishes.map(\.id)), among: [card])
        try #require(candidates.count == names.count)
        return candidates
    }
}
