import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

@Suite("記録の種類の名前")
struct RecordKindRegistryNamesTests {
    @Test("メモリの登録簿の種類が、サーバーの種類の名前の列挙と過不足なく揃っていること")
    func matchesServerKindNames() {
        let deviceNames = Set(RecordKindRegistry<RecordCacheMock>.ok().names.map(\.serverName))

        #expect(deviceNames == ServerRecordKindNames.names)
        #expect(
            deviceNames == [
                "account_settings", "ai_utterance", "amount_question", "daily_guide", "dish",
                "dish_estimation_status", "expenditure_estimate", "goal", "ingredient", "meal",
                "meal_estimation_status", "meal_feedback", "missing_meal_question", "notice",
                "personal_note", "personal_note_reading", "sent_text", "sent_text_status",
                "subscription_status", "usual_dishes", "usual_meal_times", "usual_weighing_time",
                "weekly_review", "weight_record", "weight_trend",
            ])
    }

    @Test("端末の種類の名前は、すべてに対応するサーバーの名前があり、名前の順に並ぶこと")
    func everyKindHasServerName() {
        #expect(Set(RecordKindName.allCases.map(\.serverName)) == ServerRecordKindNames.names)
        #expect(
            RecordKindRegistry<RecordCacheMock>.ok().names.sorted()
                == RecordKindName.allCases.sorted())
    }

    @Test("キャッシュの口から作る登録簿が、端末の種類の名前を全部持つこと")
    func portedRegistryHasEveryKind() {
        let registry = RecordKindRegistry(ports: RecordCacheMock.Ports())

        #expect(Set(registry.names) == Set(RecordKindName.allCases))
    }
}
