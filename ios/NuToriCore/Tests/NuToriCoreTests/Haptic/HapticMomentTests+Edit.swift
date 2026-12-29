import Foundation
import NuToriCore
import Testing

extension HapticMomentTests {
    @Suite("編集を書いた結果のとき")
    struct Edit {
        let card: MealCard
        let dish: Dish
        let ingredient: Ingredient
        let record: WeightRecord
        let editedAt: Date
        let sentTextId: UUID
        let draft: TextDraft
        let written = UserEdit.Outcome.written(recordCount: 1)

        init() throws {
            card = try MealCard.fixture(status: .estimated)
            dish = Dish.fixture(mealId: card.meal.id)
            ingredient = Ingredient.fixture(dishId: dish.id)
            record = try WeightRecord.manual(
                72.4, at: "2026-09-24T07:12:00+09:00", in: "Asia/Tokyo")
            editedAt = try Date("2026-09-24T13:00:00+09:00", strategy: .iso8601)
            sentTextId = UUID()
            draft = TextDraft(text: "昼は親子丼")
        }

        @Test("体重を記録して書けたら、記録が書けたときになること")
        func weightCreated() {
            let edit = UserEdit.saveWeight(
                .create(
                    kilograms: record.kilograms, instant: record.instant,
                    timeZone: record.timeZone))
            #expect(HapticMoment(edit, outcome: written) == .recordWritten)
        }

        @Test("体重を直して書けたら、記録が書けたときになること")
        func weightCorrected() {
            #expect(
                HapticMoment(.saveWeight(.correct(record)), outcome: written) == .recordWritten)
        }

        @Test("写真で食事を記録して書けたら、記録が書けたときになること")
        func photoMealsRecorded() {
            #expect(
                HapticMoment(.recordPhotoMeals(.empty(), sentAt: editedAt), outcome: written)
                    == .recordWritten)
        }

        @Test("食事の時刻を直して書けたら、記録が書けたときになること")
        func mealTimeCorrected() {
            #expect(
                HapticMoment(.correctMealTime(card, eatenAt: editedAt), outcome: written)
                    == .recordWritten)
        }

        @Test("食事を消して書けたら、記録が書けたときになること")
        func mealDeleted() {
            #expect(
                HapticMoment(.deleteMeal(card, deletedAt: editedAt), outcome: written)
                    == .recordWritten)
        }

        @Test("料理を足して書けたら、記録が書けたときになること")
        func dishAdded() {
            #expect(
                HapticMoment(.addDish(named: "味噌汁", to: card), outcome: written)
                    == .recordWritten)
        }

        @Test("料理の名前を直して書けたら、記録が書けたときになること")
        func dishRenamed() {
            #expect(
                HapticMoment(.renameDish(dish, to: "カツ丼"), outcome: written) == .recordWritten)
        }

        @Test("料理の量を直して書けたら、記録が書けたときになること")
        func dishQuantityCorrected() {
            #expect(
                HapticMoment(.correctDishQuantity(dish, to: 2), outcome: written)
                    == .recordWritten)
        }

        @Test("材料の量を直して書けたら、記録が書けたときになること")
        func ingredientQuantityCorrected() {
            #expect(
                HapticMoment(.correctIngredientQuantity(ingredient, to: 150), outcome: written)
                    == .recordWritten)
        }

        @Test("料理を消して書けたら、記録が書けたときになること")
        func dishDeleted() {
            #expect(HapticMoment(.deleteDish(dish), outcome: written) == .recordWritten)
        }

        @Test("返事と一緒に当たった食事の直しを元に戻せたら、記録が書けたときになること")
        func mealCorrectionsUndone() {
            #expect(
                HapticMoment(.undoMealCorrections(aiUtteranceId: UUID()), outcome: written)
                    == .recordWritten)
        }

        @Test("主食の量を答えて書けたら、記録が書けたときになること")
        func amountQuestionAnswered() {
            let question = AmountQuestion(
                mealId: card.meal.id, ingredientId: ingredient.id, subject: "ご飯",
                estimatedGrams: 200, choices: [], answer: nil)

            #expect(
                HapticMoment(.answerAmountQuestion(question, grams: 300), outcome: written)
                    == .recordWritten)
        }

        @Test("今と同じ名前のように、書いたものが無い編集は、鳴らすときにならないこと")
        func unwritten() {
            #expect(HapticMoment(.renameDish(dish, to: dish.name), outcome: .unwritten) == nil)
        }

        @Test("返事を送り直す編集は、書けても、鳴らすときにならないこと")
        func replyResent() {
            #expect(
                HapticMoment(
                    .resendReply(sentTextId: sentTextId, reason: .halted), outcome: written)
                    == nil)
        }

        @Test("食事の推定をやり直しても、記録は変わらないので、鳴らすときにならないこと")
        func mealEstimationRetried() {
            #expect(HapticMoment(.retryMealEstimation(card), outcome: written) == nil)
        }

        @Test("食後のフィードバックを出すかを変えても、記録は変わらないので、鳴らすときにならないこと")
        func mealFeedbackSettingChanged() {
            #expect(HapticMoment(.setShowsMealFeedback(false), outcome: written) == nil)
        }

        @Test("食事の通知を出すかを変えても、記録は変わらないので、鳴らすときにならないこと")
        func mealReminderSettingChanged() {
            #expect(HapticMoment(.setRemindsMeals(false), outcome: written) == nil)
        }

        @Test("体重の通知を出すかを変えても、記録は変わらないので、鳴らすときにならないこと")
        func weightReminderSettingChanged() {
            #expect(HapticMoment(.setRemindsWeight(false), outcome: written) == nil)
        }

        @Test("知りたいことを答えると、覚えていることが増えるので、記録が書けたときになること")
        func mealFeedbackInterestAnswered() {
            #expect(
                HapticMoment(.answerMealFeedbackQuestion(.interest(.energy)), outcome: written)
                    == .recordWritten)
        }

        @Test("何も出さないと答えても、記録は変わらないので、鳴らすときにならないこと")
        func mealFeedbackDeclined() {
            #expect(
                HapticMoment(.answerMealFeedbackQuestion(.nothing), outcome: written) == nil)
        }

        @Test("覚えていることを足す・書き換える・消すのが書けたら、記録が書けたときになること")
        func personalNoteEdited() {
            let note = PersonalNote(id: UUID(), body: "魚は苦手", addedAt: .distantPast)

            #expect(
                HapticMoment(.addPersonalNote("魚は苦手"), outcome: written) == .recordWritten)
            #expect(
                HapticMoment(.rewritePersonalNote(note, to: "魚は好き"), outcome: written)
                    == .recordWritten)
            #expect(HapticMoment(.deletePersonalNote(note), outcome: written) == .recordWritten)
        }

        @Test("会話として送り直して書けたら、文章の食事が消えるので、記録が書けたときになること")
        func resentAsConversation() {
            #expect(
                HapticMoment(
                    .resendAsConversation(sentTextId: sentTextId, deletedMealCount: 1),
                    outcome: written) == .recordWritten)
        }

        @Test("文章を送って書けたら、記録が書けたときになること")
        func textSent() {
            #expect(HapticMoment(.sendText(draft), outcome: written) == .recordWritten)
        }
    }
}
