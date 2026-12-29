import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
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

        private func card(dishes: [Dish]) -> MealCard {
            MealCard(
                meal: meal, status: .estimated, recordedOnThisDevice: true,
                dishes: dishes, ingredients: [rice, lettuce],
                dishEstimationStatuses: [:], unsentDishWrites: [:])
        }

        private func shown(
            _ corrections: [MealCorrection], _ undo: MealCorrectionsUndo, dishes: [Dish]? = nil,
            deletesMeal: Bool = false, pending: [PendingEntry] = []
        ) throws -> ReplyMealCorrections? {
            let sentText = try SentText.fixture("半分残した", sentAt: "2026-09-24T13:00:00+09:00")
            let today = CalendarDay(year: 2026, month: 9, day: 24)
            let timeline = Timeline(
                input: Timeline.Input(
                    goalRecords: .fixture(), rejectedLines: [],
                    meals: deletesMeal ? [] : [card(dishes: dishes ?? [curry, salad])], notices: [],
                    usualWeighingTime: nil,
                    undelivered: UndeliveredRecords(
                        pendingEntries: pending, kinds: RecordKindRegistry.ok().synced),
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
                                mealCorrectionsUndo: undo)
                        ], streams: [:]), subscriptionNotices: [], mealReminderGuide: nil),
                firstDay: today, today: today)
            let replies = timeline.days.flatMap(\.items).compactMap { item in
                if case .reply(let reply) = item { reply } else { nil }
            }
            return try #require(replies.first).mealCorrections
        }

        private func pending(_ write: DishWrite) throws -> [PendingEntry] {
            [try PendingDishWrite(enqueuedAt: meal.sentAt, write: write).entry()]
        }

        private func pending(_ write: IngredientWrite) throws -> [PendingEntry] {
            [try PendingIngredientWrite(enqueuedAt: meal.sentAt, write: write).entry()]
        }

        @Test("当てた直しを届いた順に出し、サーバーがまだ戻せるという返事だけを元に戻せること")
        func undoesWhenServerCan() throws {
            let corrections = [
                halvedCurry, moreRice, renamedSalad, deletedDressing, deletedMisoSoup,
            ]

            #expect(
                try shown(corrections, .available) == .corrected(corrections, canUndo: true))
            #expect(
                try shown(corrections, .unavailable) == .corrected(corrections, canUndo: false))
        }

        @Test("直した料理かその材料への、まだ送っていない書き込みがあるあいだは、元に戻せないこと")
        func waitsForUnsentEdits() throws {
            let quantity = DishCorrection.Quantity(value: 0.8, proportionedIngredients: [])
            let edits = [
                try pending(.update(.init(id: curry.id, name: curry.name, quantity: quantity))),
                try pending(
                    .estimateIngredient(.init(dishId: curry.id, name: "福神漬け", amount: nil))),
                try pending(.update(ingredientId: rice.id, quantity: 300)),
                try pending(.delete(dishId: curry.id)),
            ]

            for edit in edits {
                #expect(
                    try shown([halvedCurry], .available, pending: edit)
                        == .corrected([halvedCurry], canUndo: false))
            }
        }

        @Test("直した料理の一部だけに、まだ送っていない書き込みがあるなら、元に戻せること")
        func undoesRemainingDishes() throws {
            let corrections = [halvedCurry, renamedSalad]

            #expect(
                try shown(
                    corrections, .available, pending: try pending(.delete(dishId: salad.id)))
                    == .corrected(corrections, canUndo: true))
        }

        @Test("直した食事を消したなら、サーバーの返事を待たずに、元に戻せないこと")
        func keepsMealDeleted() throws {
            #expect(
                try shown([halvedCurry], .available, deletesMeal: true)
                    == .corrected([halvedCurry], canUndo: false))
        }

        @Test("返事が直していない料理への、まだ送っていない書き込みがあっても、元に戻せること")
        func ignoresUnrelatedUnsentEdits() throws {
            #expect(
                try shown(
                    [halvedCurry], .available,
                    pending: try pending(.update(ingredientId: lettuce.id, quantity: 20)))
                    == .corrected([halvedCurry], canUndo: true))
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

        @Test("元に戻した返事は、元に戻したことだけを出すこと")
        func showsUndone() throws {
            #expect(try shown([halvedCurry], .undone) == .undone)
        }

        @Test("直しの無い返事には、何も付けないこと")
        func addsNothingWithoutCorrections() throws {
            #expect(try shown([], .unavailable) == nil)
        }
    }
}
