import NuToriAPI
import NuToriCore
import Testing

@Suite("いつもの食事の時刻の同期の形")
struct UsualMealTimesSyncingTests {
    static let lunch = SyncChange.usualMealTimes(
        SyncedUsualMealTimes(times: [
            .init(
                slot: .lunch, minuteOfDay: 720, slotStartMinuteOfDay: 630, slotEndMinuteOfDay: 900)
        ]))

    @Suite("時刻が届いたとき")
    struct Arrived {
        let syncing = UsualMealTimesSyncing()
        let cache = MemorySingleRecordCache<UsualMealTimes>()

        init() throws {
            try syncing.apply([UsualMealTimesSyncingTests.lunch], to: cache)
        }

        @Test("届いた時刻と、記録があるかを見る時間の幅をキャッシュに入れること")
        func stores() {
            #expect(cache.read() == .lunchAtNoon)
        }

        @Test("学べた時間帯が無くなった印で、空にすること")
        func clearsOnAbsence() throws {
            try syncing.apply([.usualMealTimesAbsence], to: cache)

            #expect(cache.read() == nil)
        }

        @Test("ほかの種類の変更は、キャッシュを変えないこと")
        func keepsWithoutChange() throws {
            try syncing.apply([.unknown(kind: "note")], to: cache)

            #expect(cache.read() == .lunchAtNoon)
        }
    }
}
