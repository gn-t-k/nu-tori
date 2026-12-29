import Foundation
import NuToriCore
import Testing

extension HapticMomentTests {
    @Suite("会話から覚えることの編集を書いた結果のとき")
    struct ConversationMemoryEdit {
        let written = UserEdit.Outcome.written(recordCount: 1)

        @Test("会話から覚えるかを変えても、記録は変わらないので、鳴らすときにならないこと")
        func remembersFromConversationChanged() {
            #expect(HapticMoment(.setRemembersFromConversation(false), outcome: written) == nil)
        }

        @Test("健康の事情を覚えるかを変えても、記録は変わらないので、鳴らすときにならないこと")
        func remembersHealthConditionsChanged() {
            #expect(HapticMoment(.setRemembersHealthConditions(true), outcome: written) == nil)
        }

        @Test("覚えてよいと答えて書けたら、覚えていることが増えるので、記録が書けたときになること")
        func questionAccepted() {
            #expect(
                HapticMoment(
                    .answerPersonalNoteQuestion(changeId: UUID(), remembers: true),
                    outcome: written) == .recordWritten)
        }

        @Test("覚えないと答えても、記録は変わらないので、鳴らすときにならないこと")
        func questionDeclined() {
            #expect(
                HapticMoment(
                    .answerPersonalNoteQuestion(changeId: UUID(), remembers: false),
                    outcome: written) == nil)
        }

        @Test("覚えたことを元に戻して書けたら、記録が書けたときになること")
        func changeUndone() {
            #expect(
                HapticMoment(.undoPersonalNoteChange(changeId: UUID()), outcome: written)
                    == .recordWritten)
        }
    }
}
