import Foundation
import NuToriAPI
import NuToriCore
import Testing

@Suite("記録の無い日が多い食事の質問の同期の形")
struct MissingMealQuestionSyncingTests {
    let syncing = MissingMealQuestionSyncing()
    let cache = MemoryKeyedRecordCache<MissingMealQuestion, UUID>(id: \.id)
    let id = UUID()

    init() throws {
        try syncing.apply(
            [
                .missingMealQuestion(
                    .init(
                        id: id, slot: .lunch, askedOn: "2026-10-19", missingDayCount: 8,
                        answer: .skipped))
            ], to: cache)
    }

    @Test("届いた質問が、答えとともにキャッシュに入ること")
    func storesArrived() {
        #expect(
            cache.all() == [
                MissingMealQuestion(
                    id: id, slot: .lunch, askedDay: CalendarDay(year: 2026, month: 10, day: 19),
                    missingDayCount: 8, answer: .skipped)
            ])
    }

    @Test("答えの無い質問が届くと、答えがキャッシュから外れること")
    func clearsAnswer() throws {
        try syncing.apply(
            [
                .missingMealQuestion(
                    .init(
                        id: id, slot: .lunch, askedOn: "2026-10-19", missingDayCount: 8,
                        answer: nil))
            ], to: cache)

        #expect(cache.all().map(\.answer) == [nil])
    }

    @Test("空にすると、質問がキャッシュから無くなること")
    func erases() throws {
        try syncing.erase(cache)

        #expect(cache.all().isEmpty)
    }
}
