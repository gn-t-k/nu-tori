import Foundation
import NuToriCore
import Testing

@Suite("入力欄の下書き")
struct ComposerDraftTests {
    static func draft(typed text: String, photoCount: Int) -> ComposerDraft {
        ComposerDraft(
            mealId: UUID(), sentTextId: UUID(), text: TextDraft(text: text),
            photos: (0..<photoCount).map { _ in .takenAtLunch() })
    }

    @Suite("写真も文も無いとき")
    struct Empty {
        let draft = ComposerDraft.empty()

        @Test("送れないこと")
        func cannotSend() {
            #expect(!draft.canSend)
        }
    }

    @Suite("写真が1枚で、文が空のとき")
    struct PhotoOnly {
        let draft = ComposerDraftTests.draft(typed: "", photoCount: 1)

        @Test("送れること")
        func canSend() {
            #expect(draft.canSend)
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
            #expect(draft.dishes == [.usualDish(candidates[0], filtered: true)])
            #expect(draft.text == .empty)
            #expect(draft.canSend)
            #expect(!draft.isBlank)
        }

        @Test("同じ名前の料理を、もう一度は載せないこと")
        mutating func ignoresSameName() throws {
            draft.attach(try #require(UsualDishCandidate.named(["料理1"]).first))

            #expect(draft.dishes.count == 1)
        }

        @Test("元の料理を消していつもの料理から無くなったら、載せた料理からも外すこと")
        mutating func dropsGoneDish() {
            draft.attach(candidates[1])
            draft.updateUsualDishes(to: Array(candidates.dropFirst()))

            #expect(draft.dishes == [.usualDish(candidates[1], filtered: false)])
        }

        @Test("同じ名前の新しい料理に替わったら、載せた料理もそれに替え、絞って載せたことは残すこと")
        mutating func followsNewestDish() throws {
            let newest = try UsualDishCandidate.named(["料理1"])
            draft.updateUsualDishes(to: newest)

            #expect(draft.dishes == newest.map { .usualDish($0, filtered: true) })
        }

        @Test("外すと、もとの空の下書きに戻ること")
        mutating func detaches() {
            draft.removeDish(id: candidates[0].dish.id)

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

            #expect(draft.dishes.map(\.contents) == candidates.prefix(20).map(\.contents))
        }
    }

    @Suite("書きかけの文があり、いつもの料理を1品載せたところに、過去の食事と同じものを載せたとき")
    struct RepeatedMealAttached {
        let usualDish: UsualDishCandidate
        let card: MealCard
        let mealRepeat: MealRepeat
        var draft = ComposerDraft.empty()

        init() throws {
            usualDish = try #require(UsualDishCandidate.named(["ご飯"]).first)
            card = try Self.card(names: ["ご飯", "味噌汁"])
            mealRepeat = try #require(MealRepeat(of: card))
            draft.attach(usualDish)
            draft.text = TextDraft(text: "おいしかった")
            draft.attach(mealRepeat)
        }

        private static func card(names: [String]) throws -> MealCard {
            let meal = try Meal.fixture(
                eatenAt: "2026-09-21T07:00:00+09:00", sentAt: "2026-09-21T07:01:00+09:00")
            let dishes = names.enumerated().map {
                Dish.fixture(mealId: meal.id, name: $0.element, positionInMeal: $0.offset)
            }
            return MealCard(
                meal: meal, status: .estimated, recordedOnThisDevice: false, dishes: dishes,
                ingredients: dishes.map { .fixture(dishId: $0.id) },
                dishEstimationStatuses: [:], unsentDishWrites: [:])
        }

        @Test("同じ名前の料理があっても全部の料理を足し、書きかけの文を残すこと")
        func addsAllDishes() {
            #expect(
                draft.dishes == [.usualDish(usualDish, filtered: false)]
                    + mealRepeat.dishes.map { .repeated($0) })
            #expect(draft.text.text == "おいしかった")
        }

        @Test("同じ食事をもう一度載せても、増えないこと")
        mutating func ignoresSameMeal() {
            let before = draft
            draft.attach(mealRepeat)

            #expect(draft == before)
        }

        @Test("いつもの料理の候補に無くても、食事が残っていれば載せたままにすること")
        mutating func survivesCandidateUpdate() {
            draft.updateUsualDishes(to: [])
            draft.updateRepeatedDishes(among: [card])

            #expect(draft.dishes == mealRepeat.dishes.map { .repeated($0) })
        }

        @Test("元の食事が消えたら、その食事の料理だけを外すこと")
        mutating func dropsDishesOfGoneMeal() {
            draft.updateRepeatedDishes(among: [])

            #expect(draft.dishes == [.usualDish(usualDish, filtered: false)])
        }

        @Test("元の料理の量を直したら、直した量に替えること")
        mutating func followsCorrectedDish() throws {
            let rice = mealRepeat.dishes[0]
            let corrected = DishContents(
                dish: rice.dish, ingredients: [.fixture(dishId: rice.dish.id, quantity: 300)],
                progress: .settled, failedAdditionName: nil)
            let correctedCard = MealCard(
                meal: card.meal, status: .estimated, recordedOnThisDevice: false,
                dishes: mealRepeat.dishes.map(\.dish),
                ingredients: corrected.ingredients + mealRepeat.dishes[1].ingredients,
                dishEstimationStatuses: [:], unsentDishWrites: [:])
            draft.updateRepeatedDishes(among: [correctedCard])

            #expect(
                draft.dishes.dropFirst().map(\.contents) == [corrected, mealRepeat.dishes[1]])
        }

        @Test("いつもの料理の替わりが、載せた食事の料理と同じものになったら、重ねないこと")
        mutating func avoidsDuplicatingRepeatedDish() {
            let candidates = UsualDishCandidate.candidates(
                of: UsualDishes(dishIds: [mealRepeat.dishes[0].dish.id]), among: [card])
            draft.updateUsualDishes(to: candidates)

            #expect(draft.dishes == mealRepeat.dishes.map { .repeated($0) })
        }

        @Test("足すと 20 品を超える食事は、1品も載せないこと")
        mutating func refusesMealBeyondLimit() throws {
            let names = (1...18).map { "料理\($0)" }
            let before = draft
            draft.attach(try #require(MealRepeat(of: Self.card(names: names))))
            #expect(draft == before)

            draft.attach(try #require(MealRepeat(of: Self.card(names: Array(names.prefix(17))))))
            #expect(draft.dishes.count == 20)
        }
    }
}
