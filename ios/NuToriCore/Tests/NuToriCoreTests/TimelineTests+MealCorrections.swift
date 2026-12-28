import Foundation
import NuToriAPI
import NuToriCore
import Testing

extension TimelineTests {
    @Suite("返事と一緒に当たった食事の直し")
    struct MealCorrections {
        let meal: Meal
        let curry: Dish
        let salad: Dish
        let rice: Ingredient
        let lettuce: Ingredient
        let dressingId = UUID()

        init() throws {
            meal = try .fixture(
                eatenAt: "2026-09-24T12:20:00+09:00", sentAt: "2026-09-24T12:21:00+09:00")
            curry = Dish.fixture(
                mealId: meal.id, name: "カレーライス",
                quantity: .init(value: 0.5, unit: "人前", source: .corrected))
            salad = Dish.fixture(mealId: meal.id, name: "和風サラダ", positionInMeal: 1)
            rice = Ingredient.fixture(dishId: curry.id, name: "ご飯", quantity: 250)
            lettuce = Ingredient.fixture(dishId: salad.id, name: "レタス", quantity: 40)
        }

        private var halvedCurry: MealCorrection {
            correction(curry, .dishQuantity(.init(unit: "人前", from: 1, to: 0.5)))
        }

        private var moreRice: MealCorrection {
            MealCorrection(
                mealId: meal.id, dishId: curry.id, name: "ご飯",
                change: .ingredientQuantity(
                    .init(ingredientId: rice.id, dishName: "カレーライス"),
                    .init(unit: "g", from: 200, to: 250)))
        }

        private var renamedSalad: MealCorrection {
            MealCorrection(
                mealId: meal.id, dishId: salad.id, name: "サラダ", change: .dishName(to: "和風サラダ"))
        }

        private var deletedDressing: MealCorrection {
            MealCorrection(
                mealId: meal.id, dishId: salad.id, name: "ドレッシング",
                change: .ingredientDeletion(.init(ingredientId: dressingId, dishName: "サラダ")))
        }

        private var deletedMisoSoup: MealCorrection {
            MealCorrection(
                mealId: meal.id, dishId: UUID(), name: "味噌汁", change: .dishDeletion)
        }

        private func correction(_ dish: Dish, _ change: MealCorrection.Change) -> MealCorrection {
            MealCorrection(mealId: meal.id, dishId: dish.id, name: dish.name, change: change)
        }

        private func card(
            dishes: [Dish]? = nil, ingredients: [Ingredient]? = nil,
            unsentDishWrites: [UUID: UnsentDishWrite] = [:]
        ) -> MealCard {
            MealCard(
                meal: meal, status: .estimated, recordedOnThisDevice: true,
                dishes: dishes ?? [curry, salad], ingredients: ingredients ?? [rice, lettuce],
                dishEstimationStatuses: [:], unsentDishWrites: unsentDishWrites)
        }

        private func shown(
            _ corrections: [MealCorrection], cards: [MealCard], undone: Bool = false
        ) throws -> ReplyMealCorrections? {
            let sentText = try SentText.fixture("半分残した", sentAt: "2026-09-24T13:00:00+09:00")
            let today = CalendarDay(year: 2026, month: 9, day: 24)
            let timeline = Timeline(
                input: Timeline.Input(
                    goalRecords: .fixture(), rejectedLines: [], meals: cards, notices: [],
                    usualWeighingTime: nil, undelivered: .none,
                    conversation: Timeline.Conversation(
                        sentTexts: [sentText],
                        statuses: [
                            sentText.id: SentTextStatus(
                                classification: .conversation, reply: .replied)
                        ],
                        replies: [
                            AiUtterance(
                                id: UUID(), body: "直しました。", sentTextId: sentText.id,
                                mealIds: [meal.id], mealCorrections: corrections,
                                mealCorrectionsUndone: undone)
                        ], streams: [:]), subscriptionNotices: []),
                firstDay: today, today: today)
            let replies = timeline.days.flatMap(\.items).compactMap { item in
                if case .reply(let reply) = item { reply } else { nil }
            }
            return try #require(replies.first).mealCorrections
        }

        private func curry(quantity: Double, unit: String = "人前") -> Dish {
            Dish.fixture(
                id: curry.id, mealId: meal.id, name: "カレーライス",
                quantity: .init(value: quantity, unit: unit, source: .corrected))
        }

        @Test("当てた直しを届いた順に出し、どの直しも、直した値のままなら元に戻せること")
        func undoesEveryStandingCorrection() throws {
            let corrections = [
                halvedCurry, moreRice, renamedSalad, deletedDressing, deletedMisoSoup,
            ]

            #expect(
                try shown(corrections, cards: [card()]) == .corrected(corrections, canUndo: true))
            for correction in corrections {
                #expect(
                    try shown([correction], cards: [card()])
                        == .corrected([correction], canUndo: true))
            }
        }

        @Test("変えたことを、材料には料理の名前を添えて、目と耳に同じ中身で伝えること")
        func describesEveryChange() {
            let corrections = [
                halvedCurry, renamedSalad, deletedMisoSoup, moreRice, deletedDressing,
            ]

            #expect(
                corrections.map(\.text) == [
                    "カレーライス  1人前 → 0.5人前", "サラダ → 和風サラダ", "味噌汁 を消しました",
                    "ご飯  200 g → 250 g", "ドレッシング を消しました",
                ])
            #expect(
                corrections.map(\.dishNameOfIngredient) == [nil, nil, nil, "カレーライス", "サラダ"])
            #expect(
                corrections.map(\.spokenText) == [
                    "カレーライスを1人前から0.5人前に直しました", "サラダを和風サラダに直しました",
                    "味噌汁を消しました", "カレーライスのご飯を200 gから250 gに直しました",
                    "サラダのドレッシングを消しました",
                ])
        }

        @Test("あとから全部を別の値に変えたなら、行だけを出し、元に戻せないこと")
        func keepsValuesChangedLater() throws {
            let renamed = Dish.fixture(
                id: salad.id, mealId: meal.id, name: "シーザーサラダ", positionInMeal: 1)
            let moreRiceLater = Ingredient.fixture(
                id: rice.id, dishId: curry.id, name: "ご飯", quantity: 300)

            #expect(
                try shown(
                    [halvedCurry, moreRice, renamedSalad],
                    cards: [
                        card(
                            dishes: [curry(quantity: 0.8), renamed],
                            ingredients: [moreRiceLater, lettuce])
                    ])
                    == .corrected([halvedCurry, moreRice, renamedSalad], canUndo: false))
            #expect(
                try shown([halvedCurry], cards: [card(dishes: [curry(quantity: 0.5, unit: "皿")])])
                    == .corrected([halvedCurry], canUndo: false))
        }

        @Test("一部だけをあとから変えたなら、残りを元に戻せること")
        func undoesRemaining() throws {
            #expect(
                try shown(
                    [halvedCurry, renamedSalad],
                    cards: [card(dishes: [curry(quantity: 0.8), salad])])
                    == .corrected([halvedCurry, renamedSalad], canUndo: true))
        }

        @Test("直した値との差が丸めの誤差なら元に戻せ、直す前の値のほうに近ければ戻せないこと")
        func toleratesRounding() throws {
            let third = correction(
                curry, .dishQuantity(.init(unit: "人前", from: 1, to: 0.33)))
            let slightly = correction(
                curry, .dishQuantity(.init(unit: "人前", from: 0.5, to: 0.504)))

            #expect(
                try shown([third], cards: [card(dishes: [curry(quantity: 1.0 / 3)])])
                    == .corrected([third], canUndo: true))
            #expect(
                try shown([third], cards: [card(dishes: [curry(quantity: 0.34)])])
                    == .corrected([third], canUndo: false))
            #expect(
                try shown([slightly], cards: [card(dishes: [curry(quantity: 0.5)])])
                    == .corrected([slightly], canUndo: false))
        }

        @Test("食事が無いあいだは元に戻せず、食事が届けば戻せること")
        func waitsForMeal() throws {
            let corrections = [halvedCurry, renamedSalad, deletedMisoSoup]

            #expect(
                try shown(corrections, cards: []) == .corrected(corrections, canUndo: false))
            #expect(
                try shown(corrections, cards: [card()]) == .corrected(corrections, canUndo: true))
        }

        @Test("直した料理をあとから消したなら、元に戻せないこと")
        func keepsDishDeletedLater() throws {
            let corrections = [renamedSalad, deletedDressing]

            #expect(
                try shown(corrections, cards: [card(dishes: [curry], ingredients: [rice])])
                    == .corrected(corrections, canUndo: false))
        }

        @Test("量を戻す料理を推定し直しているあいだは、サーバーが量の直しを断るので、元に戻せないこと")
        func waitsForReestimation() throws {
            #expect(
                try shown(
                    [halvedCurry, renamedSalad],
                    cards: [card(unsentDishWrites: [curry.id: .estimation])])
                    == .corrected([halvedCurry, renamedSalad], canUndo: false))
            #expect(
                try shown(
                    [halvedCurry, renamedSalad],
                    cards: [card(unsentDishWrites: [salad.id: .estimation])])
                    == .corrected([halvedCurry, renamedSalad], canUndo: true))
        }

        @Test("元に戻した返事は、元に戻したことだけを出すこと")
        func showsUndone() throws {
            #expect(try shown([halvedCurry], cards: [card()], undone: true) == .undone)
        }

        @Test("直しの無い返事には、何も付けないこと")
        func addsNothingWithoutCorrections() throws {
            #expect(try shown([], cards: [card()]) == nil)
        }
    }
}
