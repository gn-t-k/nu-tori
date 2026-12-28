import Foundation
import NuToriAPI
import NuToriCore
import Testing

extension TimelineTests {
    @Suite("返事が示した食事の直し方")
    struct MealCorrections {
        static let currySuggestion = MealCorrection.QuantityChange(unit: "人前", from: 1, to: 0.5)

        let meal: Meal
        let curry: Dish
        let salad: Dish
        let rice: Ingredient
        let dressing: Ingredient
        let lettuce: Ingredient

        init() throws {
            meal = try .fixture(
                eatenAt: "2026-09-24T12:20:00+09:00", sentAt: "2026-09-24T12:21:00+09:00")
            curry = Self.curry(in: meal, quantity: 1)
            salad = Dish.fixture(mealId: meal.id, name: "サラダ", positionInMeal: 1)
            rice = Ingredient.fixture(dishId: curry.id, name: "ご飯", quantity: 200)
            dressing = Ingredient.fixture(
                dishId: salad.id, name: "ドレッシング", quantity: 15, positionInDish: 1)
            lettuce = Ingredient.fixture(dishId: salad.id, name: "レタス", quantity: 40)
        }

        private static func curry(
            in meal: Meal, id: UUID = UUID(), name: String = "カレーライス", quantity: Double,
            unit: String = "人前"
        ) -> Dish {
            Dish.fixture(
                id: id, mealId: meal.id, name: name,
                quantity: .init(value: quantity, unit: unit, source: .estimated))
        }

        private func card(
            status: MealEstimationStatus = .estimated,
            dishes: [Dish]? = nil, ingredients: [Ingredient]? = nil,
            unsentDishWrites: [UUID: UnsentDishWrite] = [:]
        ) -> MealCard {
            MealCard(
                meal: meal, status: status, recordedOnThisDevice: true,
                dishes: dishes ?? [curry, salad],
                ingredients: ingredients ?? [rice, dressing, lettuce],
                dishEstimationStatuses: [:], unsentDishWrites: unsentDishWrites)
        }

        private func offer(
            _ corrections: [MealCorrection], cards: [MealCard], mealIds: [UUID]? = nil
        ) throws -> MealCorrectionOffer? {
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
                                id: UUID(), body: "直しますね。", sentTextId: sentText.id,
                                mealIds: mealIds ?? [meal.id], mealCorrections: corrections)
                        ], streams: [:]), subscriptionNotices: []),
                firstDay: today, today: today)
            let replies = timeline.days.flatMap(\.items).compactMap { item in
                if case .reply(let reply) = item { reply } else { nil }
            }
            return try #require(replies.first).mealCorrections
        }

        private var halvedCurry: MealCorrection {
            .dishQuantity(dishId: curry.id, name: "カレーライス", change: Self.currySuggestion)
        }

        private func curryOffer(
            quantity: Double, unit: String = "人前",
            suggesting change: MealCorrection.QuantityChange = currySuggestion
        ) throws -> MealCorrectionOffer? {
            try offer(
                [.dishQuantity(dishId: curry.id, name: "カレーライス", change: change)],
                cards: [
                    card(dishes: [
                        Self.curry(in: meal, id: curry.id, quantity: quantity, unit: unit)
                    ])
                ])
        }

        @Test("今の値が前の値と同じ直しを、届いた順に、直せる行として出すこと")
        func offersEveryTypeWhileUnchanged() throws {
            let corrections: [MealCorrection] = [
                halvedCurry,
                .dishName(dishId: curry.id, name: "カレーライス", toName: "ハヤシライス"),
                .dishDeletion(dishId: salad.id, name: "サラダ"),
                .ingredientQuantity(
                    ingredientId: rice.id, name: "ご飯", change: .init(unit: "g", from: 200, to: 250)),
                .ingredientDeletion(ingredientId: dressing.id, name: "ドレッシング"),
            ]

            let offer = try #require(try offer(corrections, cards: [card()]))

            #expect(offer.applicableCorrections == corrections)
            #expect(!offer.isApplied)
            #expect(
                offer.lines.map(\.text) == [
                    "カレーライス  1人前 → 0.5人前", "カレーライス → ハヤシライス", "サラダ を消す",
                    "ご飯  200 g → 250 g", "ドレッシング を消す",
                ])
            #expect(
                offer.lines.map(\.dishNameOfIngredient) == [nil, nil, nil, "カレーライス", "サラダ"])
            #expect(
                offer.lines.map(\.spokenText) == [
                    "カレーライスを1人前から0.5人前に直す", "カレーライスをハヤシライスに直す", "サラダを消す",
                    "カレーライスのご飯を200 gから250 gに直す", "サラダのドレッシングを消す",
                ])
        }

        @Test("今の値が直したあとの値なら、直したとすること")
        func treatsMatchingValuesAsApplied() throws {
            let offer = try #require(
                try offer(
                    [
                        halvedCurry,
                        .dishName(dishId: salad.id, name: "和風サラダ", toName: "サラダ"),
                        .ingredientQuantity(
                            ingredientId: lettuce.id, name: "レタス",
                            change: .init(unit: "g", from: 80, to: 40)),
                    ],
                    cards: [
                        card(dishes: [
                            Self.curry(in: meal, id: curry.id, quantity: 0.5), salad,
                        ])
                    ]))

            #expect(offer.lines.count == 3)
            #expect(offer.isApplied)
            #expect(offer.applicableCorrections.isEmpty)
        }

        @Test("一部だけ直してあるときは、残りだけを当てる直しにすること")
        func appliesOnlyRemaining() throws {
            let remaining = MealCorrection.dishDeletion(dishId: salad.id, name: "サラダ")

            let offer = try #require(
                try offer(
                    [halvedCurry, remaining],
                    cards: [
                        card(dishes: [
                            Self.curry(in: meal, id: curry.id, quantity: 0.5), salad,
                        ])
                    ]))

            #expect(offer.lines.map(\.isApplied) == [true, false])
            #expect(offer.applicableCorrections == [remaining])
            #expect(!offer.isApplied)
        }

        @Test("ほかの値か単位に変わっていれば、出さないこと")
        func hidesChangedValues() throws {
            #expect(try curryOffer(quantity: 2) == nil)
            #expect(try curryOffer(quantity: 1, unit: "皿") == nil)
            #expect(
                try offer(
                    [
                        .dishName(dishId: curry.id, name: "シチュー", toName: "ハヤシライス"),
                        .dishDeletion(dishId: salad.id, name: "和風サラダ"),
                    ], cards: [card()]) == nil)
        }

        @Test("小数2桁への丸めのずれは同じ値とみなし、近いほうの値で決めること")
        func toleratesRounding() throws {
            let third = MealCorrection.QuantityChange(unit: "人前", from: 1, to: 0.33)
            #expect(try curryOffer(quantity: 1.0 / 3, suggesting: third)?.isApplied == true)
            #expect(try curryOffer(quantity: 0.34, suggesting: third) == nil)

            let slight = MealCorrection.QuantityChange(unit: "人前", from: 1.004, to: 1.01)
            #expect(try curryOffer(quantity: 1.004, suggesting: slight)?.isApplied == false)
            #expect(try curryOffer(quantity: 1.01, suggesting: slight)?.isApplied == true)
        }

        @Test("推定を待っている食事と料理の直しは、出さないこと")
        func hidesWhileAwaitingEstimation() throws {
            let corrections = [
                halvedCurry,
                .ingredientDeletion(ingredientId: rice.id, name: "ご飯"),
            ]
            #expect(try offer(corrections, cards: [card(status: .estimating)]) == nil)
            #expect(
                try offer(
                    corrections, cards: [card(unsentDishWrites: [curry.id: .estimation])]) == nil)
        }

        @Test("料理や材料が無ければ、名前と量の直しは出さないこと")
        func hidesValueCorrectionsOfGoneRecords() throws {
            #expect(
                try offer(
                    [
                        halvedCurry,
                        .dishName(dishId: curry.id, name: "カレーライス", toName: "ハヤシライス"),
                        .ingredientQuantity(
                            ingredientId: rice.id, name: "ご飯",
                            change: .init(unit: "g", from: 200, to: 250)),
                    ], cards: [card(dishes: [salad], ingredients: [dressing, lettuce])]) == nil)
        }

        @Suite("消す直しの相手がもう無いとき")
        struct Deleted {
            let base: MealCorrections
            let dishDeletion: MealCorrection
            let ingredientDeletion: MealCorrection

            init() throws {
                base = try MealCorrections()
                dishDeletion = .dishDeletion(dishId: base.salad.id, name: "サラダ")
                ingredientDeletion = .ingredientDeletion(
                    ingredientId: base.dressing.id, name: "ドレッシング")
            }

            @Test("返事が指し示す食事の料理が届いていれば、直したとすること")
            func treatsAsApplied() throws {
                let withoutSalad = base.card(dishes: [base.curry], ingredients: [base.rice])
                let withoutDressing = base.card(ingredients: [base.rice, base.lettuce])

                #expect(try base.offer([dishDeletion], cards: [withoutSalad])?.isApplied == true)
                #expect(
                    try base.offer([ingredientDeletion], cards: [withoutDressing])?.isApplied
                        == true)
            }

            @Test("食事か料理がまだ届いていないか、どの食事の直しか分からなければ、出さないこと")
            func hidesBeforeArrival() throws {
                let withoutSalad = base.card(dishes: [base.curry], ingredients: [base.rice])

                #expect(try base.offer([dishDeletion], cards: []) == nil)
                #expect(
                    try base.offer(
                        [dishDeletion], cards: [base.card(dishes: [], ingredients: [])]) == nil)
                #expect(
                    try base.offer(
                        [dishDeletion], cards: [withoutSalad], mealIds: [base.meal.id, UUID()])
                        == nil)
                #expect(
                    try base.offer([dishDeletion], cards: [withoutSalad], mealIds: []) == nil)
            }

            @Test("推定し直しで材料が入れ替わったなら、消したとしないこと")
            func hidesReplacedIngredient() throws {
                let replaced = Ingredient.fixture(
                    dishId: base.salad.id, name: "ドレッシング", quantity: 10)

                #expect(
                    try base.offer(
                        [ingredientDeletion],
                        cards: [base.card(ingredients: [base.rice, replaced])]) == nil)
                #expect(
                    try base.offer(
                        [ingredientDeletion],
                        cards: [
                            base.card(
                                ingredients: [base.rice],
                                unsentDishWrites: [base.salad.id: .estimation])
                        ]) == nil)
            }
        }

        @Test("食事の最後の料理と、料理の最後の材料は、消す直しを出さないこと")
        func keepsLastDishAndIngredient() throws {
            #expect(
                try offer(
                    [
                        .dishDeletion(dishId: curry.id, name: "カレーライス"),
                        .ingredientDeletion(ingredientId: rice.id, name: "ご飯"),
                    ], cards: [card(dishes: [curry], ingredients: [rice])]) == nil)
        }

        @Test("直し方の無い返事には、何も付けないこと")
        func offersNothingWithoutCorrections() throws {
            #expect(try offer([], cards: [card()]) == nil)
        }
    }
}
