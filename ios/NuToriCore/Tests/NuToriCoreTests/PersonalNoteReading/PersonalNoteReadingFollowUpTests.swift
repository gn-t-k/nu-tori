import Foundation
import NuToriCore
import NuToriTestSupport
import Testing

@Suite("返事が届いたあと、覚えたことを待って取りに行く")
struct PersonalNoteReadingFollowUpTests {
    let clock = WaitingClock()
    let store: SyncBoxMock<RecordCacheMock>
    let followUp: PersonalNoteReadingFollowUp
    let sentText: SentText

    init() throws {
        store = try .ok()
        sentText = try .fixture("えびは食べられない", sentAt: "2026-09-22T12:09:00+09:00")
        store.cache.sentTextCache.upsert(sentText)
        followUp = PersonalNoteReadingFollowUp(
            repliedAt: clock.now(), cache: store, now: clock.now, wait: clock.wait)
    }

    private func setReply(_ status: SentTextStatus) {
        store.cache.sentTextStatusCache.upsert(.init(sentTextId: sentText.id, status: status))
    }

    private func pullCount(afterPull: (Int) -> Void = { _ in }) async throws -> Int {
        var count = 0
        try await followUp.run {
            count += 1
            afterPull(count)
            return SyncResult(rejectedWrites: [], ending: .finished)
        }
        return count
    }

    @Test("届かなければ、15秒まで3秒おきに取りに行ってやめること")
    func stopsAfterFifteenSeconds() async throws {
        setReply(.init(classification: .conversation, reply: .replied))

        #expect(try await pullCount() == 5)
        #expect(clock.waits == Array(repeating: .seconds(3), count: 5))
    }

    @Test("届いたらやめること")
    func stopsOnArrival() async throws {
        setReply(.init(classification: .conversation, reply: .replied))

        #expect(
            try await pullCount { count in
                if count == 2 {
                    store.cache.personalNoteReadingCache.upsert(
                        PersonalNoteReading(
                            sentTextId: sentText.id, changes: [.init(id: UUID(), kind: .undone)]))
                }
            } == 2)
    }

    @Test("待っているあいだに食事の文章を送っても、先の文章から覚えたことを取りに行くこと")
    func keepsFollowingWhenMealTextFollows() async throws {
        setReply(.init(classification: .conversation, reply: .replied))
        let meal = try SentText.fixture("昼にカレー", sentAt: "2026-09-22T12:09:05+09:00")

        #expect(
            try await pullCount { _ in
                store.cache.sentTextCache.upsert(meal)
                store.cache.sentTextStatusCache.upsert(
                    .init(
                        sentTextId: meal.id,
                        status: .init(classification: .meal, reply: .notRequested)))
            } == 5)
    }

    @Test("食事と読み分けられた文章のためには、取りに行かないこと")
    func doesNotFollowMealText() async throws {
        setReply(.init(classification: .meal, reply: .notRequested))

        #expect(try await pullCount() == 0)
    }

    @Test("会話から覚えるのを止めていれば、取りに行かないこと")
    func doesNotFollowWhenOff() async throws {
        setReply(.init(classification: .conversation, reply: .replied))
        store.cache.accountSettingsCache.write(
            .fixture(sendsUsageData: true, remembersFromConversation: false))

        #expect(try await pullCount() == 0)
    }
}
