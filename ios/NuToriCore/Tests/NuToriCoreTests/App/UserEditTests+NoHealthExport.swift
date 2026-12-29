import Foundation
import NuToriCore
import Testing

extension UserEditTests {
    @Suite("ヘルスケアに出す値を、その場では変えない編集")
    struct NoHealthExport {
        @Test("材料を自分で入れても、書き出さないこと")
        func skipsEnteredIngredient() throws {
            var draft = IngredientAdditionDraft()
            draft.name = "ゆで卵"
            draft.entersNutrients = true
            draft.typedNutrients = [.energyKcal: "67"]
            let edit = try #require(draft.edit(for: .fixture()))
            guard case .enterIngredient = edit else {
                Issue.record("材料を自分で入れる編集になっていない: \(edit)")
                return
            }

            #expect(edit.healthExport == .none)
        }

        @Test("食事の推定をやり直しても、書き出さないこと")
        func skipsRetriedEstimation() throws {
            let card = try MealCard.fixture(status: .failedRetryable(notBefore: nil))

            #expect(UserEdit.retryMealEstimation(card).healthExport == .none)
        }

        @Test("返事と一緒に当たった食事の直しを元に戻しても、書き出さないこと")
        func skipsUndoneMealCorrections() {
            #expect(UserEdit.undoMealCorrections(aiUtteranceId: UUID()).healthExport == .none)
        }

        @Test("アカウントの設定を変えても、書き出さないこと")
        func skipsSettings() {
            #expect(UserEdit.setShowsMealFeedback(true).healthExport == .none)
            #expect(UserEdit.setRemindsMeals(true).healthExport == .none)
            #expect(UserEdit.setRemembersFromConversation(true).healthExport == .none)
            #expect(UserEdit.setRemembersHealthConditions(true).healthExport == .none)
        }

        @Test("食後のフィードバックで知りたいことを答えても、書き出さないこと")
        func skipsMealFeedbackAnswers() {
            #expect(
                UserEdit.answerMealFeedbackQuestion(.interest(.energy)).healthExport == .none)
            #expect(UserEdit.answerMealFeedbackQuestion(.nothing).healthExport == .none)
        }

        @Test("覚えていることを直しても、覚えてよいかに答えても、書き出さないこと")
        func skipsPersonalNotes() {
            let note = PersonalNote(id: UUID(), body: "魚は苦手", addedAt: .distantPast)

            #expect(UserEdit.addPersonalNote("魚は苦手").healthExport == .none)
            #expect(UserEdit.rewritePersonalNote(note, to: "魚は好き").healthExport == .none)
            #expect(UserEdit.deletePersonalNote(note).healthExport == .none)
            #expect(
                UserEdit.answerPersonalNoteQuestion(changeId: UUID(), remembers: true)
                    .healthExport == .none)
            #expect(
                UserEdit.answerPersonalNoteQuestion(changeId: UUID(), remembers: false)
                    .healthExport == .none)
            #expect(UserEdit.undoPersonalNoteChange(changeId: UUID()).healthExport == .none)
        }
    }
}
