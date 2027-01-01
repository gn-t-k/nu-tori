import Foundation
import NuToriCore
import Testing

@Suite("画面からの編集")
struct UserEditTests {
    @Suite("書いたあとにヘルスケアへ書き出すもの")
    struct HealthExport {
        @Suite("体重の編集")
        struct Weight {
            let create: UserEdit
            let correct: UserEdit

            init() throws {
                let record = try WeightRecord.manual(
                    72.4, at: "2026-09-24T07:12:00+09:00", in: "Asia/Tokyo")
                create = .saveWeight(
                    .create(kilograms: 72.4, instant: record.instant, timeZone: record.timeZone))
                correct = .saveWeight(.correct(record))
            }

            @Test("体重を記録すると、体重記録を書き出すこと")
            func exportsCreated() {
                #expect(create.healthExport == .weightRecord)
            }

            @Test("体重を直すと、体重記録を書き出すこと")
            func exportsCorrected() {
                #expect(correct.healthExport == .weightRecord)
            }
        }

        @Suite("消す編集")
        struct Deleting {
            let deleteMeal: UserEdit
            let deleteDish: UserEdit
            let resendAsConversation: UserEdit

            init() throws {
                let card = try MealCard.fixture(status: .estimated)
                deleteMeal = .deleteMeal(
                    card, deletedAt: try Date("2026-09-24T13:00:00+09:00", strategy: .iso8601))
                deleteDish = .deleteDish(Dish.fixture(mealId: card.meal.id))
                resendAsConversation = .resendAsConversation(
                    sentTextId: UUID(), deletedMealCount: 1)
            }

            @Test("食事を消すと、栄養を書き出し直すこと")
            func exportsAfterDeletingMeal() {
                #expect(deleteMeal.healthExport == .nutrition)
            }

            @Test("料理を消すと、栄養を書き出し直すこと")
            func exportsAfterDeletingDish() {
                #expect(deleteDish.healthExport == .nutrition)
            }

            @Test("会話として送り直すと、文章の食事が消えるので、栄養を書き出し直すこと")
            func exportsAfterResendingAsConversation() {
                #expect(resendAsConversation.healthExport == .nutrition)
            }
        }

        @Suite("食事を作る・直す編集")
        struct MealEditing {
            let recordPhotoMeals: UserEdit
            let correctMealTime: UserEdit
            let addDish: UserEdit
            let renameDish: UserEdit
            let correctDishQuantity: UserEdit
            let correctIngredientQuantity: UserEdit
            let estimateIngredient: UserEdit
            let deleteIngredient: UserEdit

            init() throws {
                let card = try MealCard.fixture(status: .estimated)
                let dish = Dish.fixture(mealId: card.meal.id)
                let editedAt = try Date("2026-09-24T13:00:00+09:00", strategy: .iso8601)
                recordPhotoMeals = .recordPhotoMeals(.empty(), sentAt: editedAt)
                correctMealTime = .correctMealTime(card, eatenAt: editedAt)
                addDish = .addDish(named: "味噌汁", to: card)
                renameDish = .renameDish(dish, to: "カツ丼")
                correctDishQuantity = .correctDishQuantity(dish, to: 2)
                correctIngredientQuantity = .correctIngredientQuantity(
                    Ingredient.fixture(dishId: dish.id), to: 150)
                estimateIngredient = .estimateIngredient(
                    IngredientEstimateRequest(dishId: dish.id, name: "ゆで卵", amount: nil))
                deleteIngredient = .deleteIngredient(.fixture(dishId: dish.id))
            }

            @Test("材料を足す推定を送っても、材料を消しても、その場では書き出さないこと")
            func skipsIngredientEdits() {
                #expect(estimateIngredient.healthExport == .none)
                #expect(deleteIngredient.healthExport == .none)
            }

            @Test("材料を足す推定を送ったら、推定が終わるまで追いかけ、名前を観測に送らないこと")
            func followsIngredientEstimation() {
                #expect(estimateIngredient.aftermath(in: .gmt).followUp == .estimation)
                #expect(estimateIngredient.aftermath(in: .gmt).usage == .written(.dishCorrected))
            }

            @Test("食事の推定をやり直したら、推定が終わるまで追いかけること")
            func followsRetriedEstimation() throws {
                let card = try MealCard.fixture(status: .failedRetryable(notBefore: nil))
                let aftermath = UserEdit.retryMealEstimation(card).aftermath(in: .gmt)

                #expect(aftermath.followUp == .estimation)
            }

            @Test("写真で食事を記録しても、書き出さないこと")
            func skipsPhotoMeals() {
                #expect(recordPhotoMeals.healthExport == .none)
            }

            @Test("食事の時刻を直しても、書き出さないこと")
            func skipsMealTimeCorrection() {
                #expect(correctMealTime.healthExport == .none)
            }

            @Test("料理を足しても、書き出さないこと")
            func skipsAddedDish() {
                #expect(addDish.healthExport == .none)
            }

            @Test("料理の名前を直しても、書き出さないこと")
            func skipsRenamedDish() {
                #expect(renameDish.healthExport == .none)
            }

            @Test("料理の量を直しても、書き出さないこと")
            func skipsDishQuantityCorrection() {
                #expect(correctDishQuantity.healthExport == .none)
            }

            @Test("材料の量を直しても、書き出さないこと")
            func skipsIngredientQuantityCorrection() {
                #expect(correctIngredientQuantity.healthExport == .none)
            }
        }

        @Suite("文章の編集")
        struct TextEditing {
            let sendText: UserEdit
            let resendReply: UserEdit

            init() {
                sendText = .sendText(TextDraft(text: "こんにちは"))
                resendReply = .resendReply(sentTextId: UUID(), reason: .halted)
            }

            @Test("文章を送っても、書き出さないこと")
            func skipsSentText() {
                #expect(sendText.healthExport == .none)
            }

            @Test("写真の付いた会話を食事として記録しても、推定が届くまでは栄養が無いので、書き出さないこと")
            func skipsRecordingPhotoConversation() {
                #expect(
                    UserEdit.recordPhotoConversationAsMeal(sentTextId: UUID()).healthExport
                        == .none)
            }

            @Test("返事を作り直させても、書き出さないこと")
            func skipsReplyResend() {
                #expect(resendReply.healthExport == .none)
            }
        }
    }

    @Suite("食後のフィードバックで知りたいことを答える編集")
    struct MealFeedbackQuestion {
        @Test("何を選んでも、書いた文も選んだものも観測に送らず、そのまま同期すること")
        func reportsNothing() {
            let written = UserEdit.answerMealFeedbackQuestion(.interest(.written("腸活したい")))
            let nothing = UserEdit.answerMealFeedbackQuestion(.nothing)

            #expect(written.aftermath(in: .gmt).usage == .none)
            #expect(written.aftermath(in: .gmt).followUp == .sync)
            #expect(nothing.aftermath(in: .gmt).usage == .none)
            #expect(nothing.aftermath(in: .gmt).followUp == .sync)
        }
    }

    @Suite("返事と一緒に当たった食事の直しを、元に戻す編集")
    struct MealCorrectionsUndo {
        @Test("観測に送らず、そのまま同期すること")
        func reportsNothing() {
            let aftermath = UserEdit.undoMealCorrections(aiUtteranceId: UUID()).aftermath(in: .gmt)

            #expect(aftermath.usage == .none)
            #expect(aftermath.followUp == .sync)
        }
    }

    @Suite("主食の量に答える編集")
    struct AmountQuestionAnswer {
        @Test("観測に送らず、そのまま同期し、ヘルスケアへその場では書き出さないこと")
        func reportsNothing() {
            let edit = UserEdit.answerAmountQuestion(
                AmountQuestion(
                    mealId: UUID(), ingredientId: UUID(), subject: "ご飯", estimatedGrams: 200,
                    choices: [], answer: nil), grams: 300)

            #expect(edit.aftermath(in: .gmt).usage == .none)
            #expect(edit.aftermath(in: .gmt).followUp == .sync)
            #expect(edit.healthExport == .none)
        }
    }

    @Suite("記録の無い日が多い食事の質問に答えたとき")
    struct MissingMealQuestionAnswer {
        @Test("観測に送らず、そのまま同期し、ヘルスケアへその場では書き出さないこと")
        func reportsNothing() {
            let edit = UserEdit.answerMissingMealQuestion(
                MissingMealQuestionTests.question(.lunch), .skipped)

            #expect(edit.aftermath(in: .gmt).usage == .none)
            #expect(edit.aftermath(in: .gmt).followUp == .sync)
            #expect(edit.healthExport == .none)
        }
    }

    @Suite("文を添えた2枚の写真で食事を記録する編集")
    struct CaptionedMeal {
        @Test("写真の枚数と添えたかの旗だけを観測に送り、文の中身と長さは載せないこと")
        func reportsFlagOnly() throws {
            let edit = UserEdit.recordPhotoMeals(
                ComposerDraft(
                    mealId: UUID(), sentTextId: UUID(), text: TextDraft(text: "ご飯は半分残した"),
                    photos: [.takenAtLunch(), .takenAtLunch()]),
                sentAt: try Date("2026-09-24T13:00:00+09:00", strategy: .iso8601))

            #expect(
                edit.aftermath(in: .gmt).usage
                    == .mealRecorded(entry: .captured, photoCount: 2, captioned: true))
        }
    }

    @Suite("2食に分かれる、撮った写真と選んだ写真で食事を記録する編集")
    struct SplitMeals {
        @Test("1食目の入口を観測に送ること")
        func reportsEntryOfFirstMeal() throws {
            let edit = UserEdit.recordPhotoMeals(
                ComposerDraft(
                    mealId: UUID(), sentTextId: UUID(), text: .empty,
                    photos: [
                        .taken(at: 12, 10, entry: .captured), .taken(at: 7, 30, entry: .picked),
                    ]),
                sentAt: try Date("2026-09-24T13:00:00+09:00", strategy: .iso8601))

            #expect(
                edit.aftermath(in: .gmt).usage
                    == .mealRecorded(entry: .picked, photoCount: 2, captioned: false))
        }
    }

    @Suite("いつもの料理から食事を記録する編集で、初めに出す 20 件の外の料理も選んだとき")
    struct UsualDishMealBeyondInitiallyShown {
        let edit: UserEdit

        init() throws {
            let meal = try Meal.fixture(
                eatenAt: "2026-09-22T07:00:00+09:00", sentAt: "2026-09-22T07:01:00+09:00")
            let dishes = (0..<22).map {
                Dish.fixture(mealId: meal.id, name: "料理\($0)", positionInMeal: $0)
            }
            let card = MealCard(
                meal: meal, status: .estimated, recordedOnThisDevice: false, dishes: dishes,
                ingredients: dishes.map { Ingredient.fixture(dishId: $0.id) },
                dishEstimationStatuses: [:], unsentDishWrites: [:])
            let candidates = UsualDishCandidate.candidates(
                of: UsualDishes(dishIds: dishes.map(\.id)), among: [card])
            try #require(candidates.count == 22)
            edit = .recordUsualDishMeal(
                UsualDishSelection(
                    candidates: [candidates[21], candidates[0]], filtered: true),
                recordedAt: meal.sentAt)
        }

        @Test("食後のフィードバックが届くまで追いかけ、絞ったかと 20 件の外から選んだ数を観測に送ること")
        func reportsFilterUsage() {
            #expect(edit.aftermath(in: .gmt).followUp == .estimation)
            #expect(
                edit.aftermath(in: .gmt).usage
                    == .written(
                        .usualDishMealRecorded(filtered: true, outsideInitiallyShownCount: 1)))
        }

        @Test("その場ではヘルスケアに書き出さず、栄養の書き出しの許可を求めること")
        func recordsMeal() {
            #expect(edit.healthExport == .none)
            #expect(edit.aftermath(in: .gmt).recordsMeal)
        }
    }

    @Suite("過去の食事の料理に、いつもの料理を足して記録する編集")
    struct RepeatingMeal {
        let edit: UserEdit

        init() throws {
            let card = try MealCard.fixture(status: .estimated, nutrients: [.energyKcal: 100])
            edit = .recordUsualDishMeal(
                UsualDishSelection(
                    candidates: try UsualDishCandidate.named(["バナナ"]), filtered: true,
                    repeated: try #require(MealRepeat(of: card)).dishes),
                recordedAt: card.meal.sentAt)
        }

        @Test("食後のフィードバックが届くまで追いかけ、くり返したことだけを観測に送ること")
        func followsFeedbackAndReportsRepeat() {
            #expect(edit.aftermath(in: .gmt).followUp == .estimation)
            #expect(edit.aftermath(in: .gmt).usage == .written(.mealRepeated))
        }

        @Test("その場ではヘルスケアに書き出さず、栄養の書き出しの許可を求めること")
        func recordsMeal() {
            #expect(edit.healthExport == .none)
            #expect(edit.aftermath(in: .gmt).recordsMeal)
        }
    }
}
