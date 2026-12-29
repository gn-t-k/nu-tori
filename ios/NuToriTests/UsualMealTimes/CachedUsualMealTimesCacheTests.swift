import Foundation
import NuToriCore
import SwiftData
import Testing

@testable import NuTori

@Suite("いつもの食事の時刻のキャッシュの行")
@MainActor
struct CachedUsualMealTimesCacheTests {
    let store: SwiftDataSyncStore
    let cache: SwiftDataSingleRecordCache<CachedUsualMealTimes>
    let lunch = UsualMealTimes(times: [
        UsualMealTime(slot: .lunch, minuteOfDay: 720, slotMinutes: 630..<900)
    ])

    init() throws {
        store = try SwiftDataSyncStore(inMemory: true)
        cache = SwiftDataSingleRecordCache(context: store.container.mainContext)
        try cache.write(lunch)
        try cache.context.save()
    }

    @Test("書いた時刻と時間の幅を読めること")
    func readsBackSameRecord() throws {
        #expect(try cache.savedRecord() == lunch)
    }

    @Test("別の時刻を書くと、行を増やさず替わること")
    func replaces() throws {
        let dinner = UsualMealTimes(times: [
            UsualMealTime(slot: .dinner, minuteOfDay: 1170, slotMinutes: 1020..<1440)
        ])

        try cache.write(dinner)

        #expect(try cache.savedRecord() == dinner)
        #expect(try cache.context.fetchCount(FetchDescriptor<CachedUsualMealTimes>()) == 1)
    }

    @Test("空にすると、読んでも無いこと")
    func clears() throws {
        try cache.clear()

        #expect(try cache.savedRecord() == nil)
    }
}
