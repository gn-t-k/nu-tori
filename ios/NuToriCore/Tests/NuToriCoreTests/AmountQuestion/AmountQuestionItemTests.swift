import Foundation
import NuToriCore
import Testing

@Suite("食事のカードに出す主食の量の質問")
struct AmountQuestionItemTests {
    static let mealId = UUID(uuidString: "00000000-0000-4000-8000-0000000000a1")!
    static let dishId = UUID(uuidString: "00000000-0000-4000-8000-0000000000b1")!
    static let riceId = UUID(uuidString: "00000000-0000-4000-8000-0000000000c1")!
    static let note = PersonalNote(id: UUID(), body: "ご飯は 300 g", addedAt: .distantPast)

    static func question(
        answered grams: Double?, rememberedNoteId: UUID? = nil
    ) -> AmountQuestion {
        AmountQuestion(
            mealId: mealId, ingredientId: riceId, subject: "ご飯", estimatedGrams: 200,
            choices: [.init(label: "大盛り", grams: 300)],
            answer: grams.map { .init(grams: $0, rememberedNoteId: rememberedNoteId) })
    }

    static func rice(
        id: UUID = riceId, quantity: Double = 200, source: QuantitySource = .estimated,
        gramsPerUnit: Double = 1
    ) -> Ingredient {
        .fixture(
            id: id, dishId: dishId, name: "ご飯", quantity: quantity, quantitySource: source,
            edibleGramsPerUnit: gramsPerUnit, nutrients: [.energyKcal: 156])
    }

    static func item(
        _ question: AmountQuestion, ingredient: Ingredient = rice(),
        dishStatus: DishEstimationStatus = .estimated, otherMealSentAt: [String] = [],
        notes: [PersonalNote] = []
    ) throws -> AmountQuestionItem? {
        let meal = try Meal.fixture(
            eatenAt: "2026-11-02T12:00:00+09:00", sentAt: "2026-11-02T12:10:00+09:00", id: mealId)
        let card = MealCard(
            meal: meal, status: .estimated, recordedOnThisDevice: true,
            dishes: [.fixture(id: dishId, mealId: mealId)], ingredients: [ingredient],
            dishEstimationStatuses: [dishId: dishStatus], unsentDishWrites: [:])
        let others = try otherMealSentAt.map {
            try MealCard.fixture(sentAt: $0, status: .estimated)
        }
        return try TimelineSnapshot.fixture(
            meals: [card] + others, amountQuestions: [question], personalNotes: notes
        ).amountQuestionsByMealId[mealId]
    }

    @Suite("まだ答えていないとき")
    struct Open {
        let question = AmountQuestionItemTests.question(answered: nil)

        @Test("材料が推定した量のままなら、今の見積もりを添えて聞くこと")
        func asks() throws {
            let item = try #require(try AmountQuestionItemTests.item(question))

            #expect(item.amount == .asked(AmountQuestionItemTests.rice()))
            #expect(item.title == "ご飯の量は？")
            #expect(item.currentAmountText == "今は 200 g で見積もり")
            #expect(item.answeredText == nil)
            #expect(!item.offersChange)
        }

        @Test("食パンは、何枚切りかを聞くこと")
        func asksSliceThickness() throws {
            let bread = AmountQuestion(
                mealId: AmountQuestionItemTests.mealId,
                ingredientId: AmountQuestionItemTests.riceId, subject: "食パン",
                estimatedGrams: 200,
                choices: [
                    .init(label: "4枚切り", grams: 200), .init(label: "6枚切り", grams: 120),
                ],
                answer: nil)

            #expect(try AmountQuestionItemTests.item(bread)?.title == "食パンは何枚切り？")
        }

        @Test("単位が g でない材料は、g に直した量で比べること")
        func comparesInGrams() throws {
            let item = try AmountQuestionItemTests.item(
                question, ingredient: AmountQuestionItemTests.rice(quantity: 1, gramsPerUnit: 200))

            #expect(item?.currentAmountText == "今は 200 g で見積もり")
        }

        @Test("言葉で直して量が変わったら、聞かないこと")
        func hidesAfterAmountChanged() throws {
            let item = try AmountQuestionItemTests.item(
                question, ingredient: AmountQuestionItemTests.rice(quantity: 100))

            #expect(item == nil)
        }

        @Test("材料の量を自分で直したら、推定した量と同じでも聞かないこと")
        func hidesAfterCorrection() throws {
            let item = try AmountQuestionItemTests.item(
                question, ingredient: AmountQuestionItemTests.rice(source: .corrected))

            #expect(item == nil)
        }

        @Test("料理の名前を直して材料が入れ替わったら、聞かないこと")
        func hidesAfterIngredientReplaced() throws {
            let item = try AmountQuestionItemTests.item(
                question, ingredient: AmountQuestionItemTests.rice(id: UUID()))

            #expect(item == nil)
        }

        @Test("料理を推定し直しているあいだは、聞かないこと")
        func hidesWhileEstimating() throws {
            let item = try AmountQuestionItemTests.item(question, dishStatus: .estimating)

            #expect(item == nil)
        }

        @Test("あとから次の食事を送ったら、聞かないこと")
        func hidesAfterNextMeal() throws {
            let item = try AmountQuestionItemTests.item(
                question, otherMealSentAt: ["2026-11-02T12:10:01+09:00"])

            #expect(item == nil)
        }

        @Test("前の食事や、同時に送った食事があっても、聞くこと")
        func asksWithEarlierMeals() throws {
            let item = try AmountQuestionItemTests.item(
                question,
                otherMealSentAt: ["2026-11-02T08:00:00+09:00", "2026-11-02T12:10:00+09:00"])

            #expect(item?.amount == .asked(AmountQuestionItemTests.rice()))
        }
    }

    @Suite("答えたとき")
    struct Answered {
        let question = AmountQuestionItemTests.question(answered: 300)

        @Test("材料の今の量と、見積もりからの kcal の差を出し、変えられること")
        func showsDifference() throws {
            let item = try #require(
                try AmountQuestionItemTests.item(
                    question,
                    ingredient: AmountQuestionItemTests.rice(quantity: 300, source: .corrected)))

            #expect(item.answeredText == "ご飯 300 g（+156 kcal）")
            #expect(item.currentAmountText == "今は 300 g")
            #expect(item.offersChange)
        }

        @Test("見積もりより減らしたら、減った kcal を出すこと")
        func showsDecrease() throws {
            let item = try AmountQuestionItemTests.item(
                AmountQuestionItemTests.question(answered: 150),
                ingredient: AmountQuestionItemTests.rice(quantity: 150, source: .corrected))

            #expect(item?.answeredText == "ご飯 150 g（−78 kcal）")
        }

        @Test("見積もりと同じ量なら、kcal の差を出さないこと")
        func omitsZeroDifference() throws {
            let item = try AmountQuestionItemTests.item(
                AmountQuestionItemTests.question(answered: 200))

            #expect(item?.answeredText == "ご飯 200 g")
        }

        @Test("答えたあとに料理の画面で量を直したら、直した量を出すこと")
        func showsCurrentGrams() throws {
            let item = try AmountQuestionItemTests.item(
                question,
                ingredient: AmountQuestionItemTests.rice(quantity: 250, source: .corrected))

            #expect(item?.answeredText == "ご飯 250 g（+78 kcal）")
        }

        @Test("あとから次の食事を送っても、答えを出し続けること")
        func keepsAfterNextMeal() throws {
            let item = try AmountQuestionItemTests.item(
                question,
                ingredient: AmountQuestionItemTests.rice(quantity: 300, source: .corrected),
                otherMealSentAt: ["2026-11-02T19:00:00+09:00"])

            #expect(item?.answeredText == "ご飯 300 g（+156 kcal）")
        }

        @Test("料理を推定し直しているあいだは、答えは出したまま、変えられないこと")
        func holdsChangeWhileEstimating() throws {
            let item = try #require(
                try AmountQuestionItemTests.item(
                    question,
                    ingredient: AmountQuestionItemTests.rice(quantity: 300, source: .corrected),
                    dishStatus: .estimating))

            #expect(item.answeredText != nil)
            #expect(!item.offersChange)
        }

        @Test("材料が無くなったら、何も出さないこと")
        func hidesWithoutIngredient() throws {
            let item = try AmountQuestionItemTests.item(
                question, ingredient: AmountQuestionItemTests.rice(id: UUID()))

            #expect(item == nil)
        }
    }

    @Suite("同じ答えを覚えたとき")
    struct Remembered {
        let question = AmountQuestionItemTests.question(
            answered: 300, rememberedNoteId: AmountQuestionItemTests.note.id)

        @Test("答えと並べて、覚えたことを出すこと")
        func showsNote() throws {
            let item = try #require(
                try AmountQuestionItemTests.item(
                    question,
                    ingredient: AmountQuestionItemTests.rice(quantity: 300, source: .corrected),
                    notes: [AmountQuestionItemTests.note]))

            #expect(item.answeredText != nil)
            #expect(item.rememberedNote == AmountQuestionItemTests.note)
        }

        @Test("材料が無くなっても、覚えたことは出すこと")
        func showsNoteWithoutIngredient() throws {
            let item = try #require(
                try AmountQuestionItemTests.item(
                    question, ingredient: AmountQuestionItemTests.rice(id: UUID()),
                    notes: [AmountQuestionItemTests.note]))

            #expect(item.amount == nil)
            #expect(item.rememberedNote == AmountQuestionItemTests.note)
        }

        @Test("覚えたことを消したら、答えだけを出すこと")
        func hidesDeletedNote() throws {
            let item = try #require(
                try AmountQuestionItemTests.item(
                    question,
                    ingredient: AmountQuestionItemTests.rice(quantity: 300, source: .corrected)))

            #expect(item.answeredText != nil)
            #expect(item.rememberedNote == nil)
        }
    }

    @Suite("数字で入れるとき")
    struct Typing {
        let item: AmountQuestionItem

        init() throws {
            item = try #require(
                try AmountQuestionItemTests.item(AmountQuestionItemTests.question(answered: nil)))
        }

        @Test("0 より大きい数を受け付けること")
        func acceptsPositive() {
            #expect(item.acceptedGrams(typed: "230") == 230)
            #expect(item.acceptedGrams(typed: "0.5") == 0.5)
        }

        @Test("空・0・数でない文字は、受け付けないこと")
        func rejectsOutOfRange() {
            #expect(item.acceptedGrams(typed: "") == nil)
            #expect(item.acceptedGrams(typed: "0") == nil)
            #expect(item.acceptedGrams(typed: "大盛り") == nil)
        }
    }
}
